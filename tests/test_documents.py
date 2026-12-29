"""Tests for reading teachers' files. Uses a fake database and fake embeddings."""
import asyncio
import io
import sys
from pathlib import Path

import pytest
from docx import Document
from pypdf import PdfWriter

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from tutoring import document_processor as reader  # noqa: E402

WORD = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'


class Table:
    """Just enough of the Supabase client for one document and its passages."""

    def __init__(self, db, name):
        self.db, self.name, self.change = db, name, None

    def __getattr__(self, _):
        return lambda *args, **kwargs: self

    def update(self, values):
        self.change = lambda: self.db['document'].update(values)
        return self

    def insert(self, row):
        self.change = lambda: self.db['passages'].append(row)
        return self

    def execute(self):
        if self.change:
            self.change()
        data = self.db['document'] if self.name == 'teacher_documents' else [{'chunk_id': '1'}]
        return type('Result', (), {'data': data})


class Embedder:
    def embed_chunks(self, chunks):
        return [{**chunk, 'embedding': [0.1]} for chunk in chunks]


class BrokenEmbedder:
    def embed_chunks(self, chunks):
        raise Exception("Error code: 401 - account_deactivated key sk-secret")


def word_file():
    document, file = Document(), io.BytesIO()
    document.add_paragraph('Derivatives measure change.')
    document.save(file)
    return file.getvalue()


def pdf_file(password=None):
    writer, file = PdfWriter(), io.BytesIO()
    writer.add_blank_page(200, 200)
    if password:
        writer.encrypt(password)
    writer.write(file)
    return file.getvalue()


def process(tmp_path, name, content, kind, embedder=Embedder):
    path = tmp_path / name
    path.write_bytes(content)
    db = {'passages': [], 'document': {
        'title': 'Notes', 'status': 'processing', 'file_url': str(path), 'file_type': kind, 'metadata': {'storage_filename': 'abc.pdf'},
    }}
    processor = object.__new__(reader.DocumentProcessor)
    processor.chunker = reader.MathChunker(500, 50)
    processor.embedder = embedder()
    processor.supabase = type('Client', (), {'table': lambda _, table: Table(db, table)})()
    try:
        asyncio.run(processor.process_document('doc'))
    except Exception:
        assert db['document']['status'] == 'failed'
    return db


@pytest.mark.parametrize('name', ['notes.docx', 'NOTES.DOCX'])
def test_word_files_are_read_even_when_the_type_was_cut_short(tmp_path, name):
    db = process(tmp_path, name, word_file(), WORD[:50])
    assert db['document']['status'] == 'ready'
    assert 'Derivatives measure change.' in db['passages'][0]['content']


def test_characters_the_database_refuses_are_removed(tmp_path):
    db = process(tmp_path, 'notes.txt', 'solve for \x00 when 2\x00 = 6'.encode(), 'text/plain')
    assert db['document']['status'] == 'ready'
    assert '\x00' not in db['passages'][0]['content']


@pytest.mark.parametrize('name, content, says', [
    ('scan.pdf', pdf_file(), 'scan'),
    ('locked.pdf', pdf_file('secret'), 'password'),
    ('old.doc', b'\xd0\xcf\x11\xe0', 'PDF or .docx'),
    ('broken.pdf', b'%PDF-1.7 not really', "couldn't read this file"),
])
def test_teachers_are_told_what_is_wrong(tmp_path, name, content, says):
    db = process(tmp_path, name, content, 'application/msword' if name.endswith('.doc') else 'application/pdf')
    assert db['document']['status'] == 'failed'
    assert says in db['document']['metadata']['error']
    assert db['document']['metadata']['storage_filename'] == 'abc.pdf'
    assert db['passages'] == []


def test_an_ai_outage_is_not_blamed_on_the_file(tmp_path):
    db = process(tmp_path, 'notes.docx', word_file(), WORD, BrokenEmbedder)
    assert db['document']['metadata']['error'] == reader.AI_UNAVAILABLE
    assert 'sk-secret' not in str(db['document'])
