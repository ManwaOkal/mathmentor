"""
Processes teacher-uploaded documents (PDF, DOCX, TXT) for RAG.
"""
import os
import asyncio
import httpx
from typing import List, Dict, Any, Optional
from data_processing.chunkers import MathChunker
from data_processing.embeddings import EmbeddingGenerator
from data_processing.vector_store import VectorStore
from lib.supabase_client import get_supabase_client

# Try to import PDF/DOCX libraries, fallback to basic if not available
try:
    import pypdf
    PDF_AVAILABLE = True
except ImportError:
    try:
        import PyPDF2 as pypdf
        PDF_AVAILABLE = True
    except ImportError:
        PDF_AVAILABLE = False

try:
    from docx import Document as DocxDocument
    DOCX_AVAILABLE = True
except ImportError:
    DOCX_AVAILABLE = False


AI_UNAVAILABLE = (
    "MathMentor's AI service isn't available right now, so your file couldn't be read. "
    "There's nothing wrong with the file. Please try again later."
)
UNREADABLE = "We couldn't read this file. Try saving it again as a PDF or .docx, then upload it."


class DocumentProblem(Exception):
    """A reason a document can't be used, worded for the teacher who uploaded it."""


def teacher_message(error: Exception) -> str:
    """What to tell the teacher. The technical details stay in the server log."""
    return str(error) if isinstance(error, DocumentProblem) else UNREADABLE


class DocumentProcessor:
    """Processes teacher-uploaded documents."""
    
    def __init__(self):
        self.chunker = MathChunker(chunk_size=500, chunk_overlap=50)
        self.embedder = EmbeddingGenerator()
        self.vector_store = VectorStore()
        self.supabase = get_supabase_client()
    
    async def process_document(self, document_id: str) -> Dict[str, Any]:
        """
        Process a document: extract text, chunk, generate embeddings, store.
        Only processes if not already processed.
        
        Args:
            document_id: UUID of the document
            
        Returns:
            Processing result with chunk count
        """
        document: Dict[str, Any] = {}
        try:
            # Get document record
            doc_result = self.supabase.table('teacher_documents').select('*').eq('document_id', document_id).single().execute()
            
            if not doc_result.data:
                raise ValueError(f"Document {document_id} not found")
            
            document = doc_result.data
            
            # Check if already processed
            if document.get('status') == 'ready':
                # Check if chunks exist
                chunks_check = self.supabase.table('document_chunks').select('chunk_id').eq('document_id', document_id).limit(1).execute()
                if chunks_check.data:
                    return {
                        'success': True,
                        'chunk_count': document.get('metadata', {}).get('chunk_count', 0),
                        'document_id': document_id,
                        'message': 'Document already processed'
                    }
            
            file_url = document['file_url']
            
            print(f"[DocumentProcessor] Updating status to 'processing' for {document_id}")
            # Update status to processing
            self.supabase.table('teacher_documents').update({
                'status': 'processing'
            }).eq('document_id', document_id).execute()
            
            print(f"[DocumentProcessor] Downloading file from {file_url}")
            # Extract text from file
            text = await self._extract_text_from_file(file_url, document.get('file_type'))
            print(f"[DocumentProcessor] Extracted {len(text)} characters from document")
            
            if not text:
                raise DocumentProblem(
                    "We couldn't find any text in this file. It may be a scan or photos of pages. "
                    "Please upload a version whose text you can select."
                )
            
            # Chunk the document
            print(f"[DocumentProcessor] Chunking document...")
            chunks = self.chunker.chunk_by_difficulty(
                text,
                document.get('difficulty', 'intermediate'),
                document.get('title', 'Document')
            )
            print(f"[DocumentProcessor] Created {len(chunks)} chunks")
            
            # Add document metadata to chunks
            for i, chunk in enumerate(chunks):
                chunk['document_id'] = document_id
                chunk['page_number'] = chunk.get('metadata', {}).get('page_number', 1)
                chunk['chunk_index'] = i
                chunk['metadata'] = {
                    **chunk.get('metadata', {}),
                    'document_title': document['title'],
                    'document_type': document.get('file_type', 'unknown')
                }
            
            # Generate embeddings (this can take time - OpenAI API calls)
            print(f"[DocumentProcessor] Generating embeddings for {len(chunks)} chunks (this may take a moment)...")
            try:
                chunks = self.embedder.embed_chunks(chunks)
            except Exception as ai_error:
                raise DocumentProblem(AI_UNAVAILABLE) from ai_error
            print(f"[DocumentProcessor] Embeddings generated successfully")
            
            # Store chunks in database
            print(f"[DocumentProcessor] Storing {len(chunks)} chunks in database...")
            chunk_ids = []
            for i, chunk in enumerate(chunks):
                chunk_data = {
                    'document_id': document_id,
                    'content': chunk['content'],
                    'embedding': chunk['embedding'],
                    'page_number': chunk.get('page_number', 1),
                    'chunk_index': chunk.get('chunk_index', 0),
                    'metadata': chunk.get('metadata', {})
                }
                
                result = self.supabase.table('document_chunks').insert(chunk_data).execute()
                if result.data:
                    chunk_ids.append(result.data[0]['chunk_id'])
                
                # Log progress every 10 chunks
                if (i + 1) % 10 == 0:
                    print(f"[DocumentProcessor] Stored {i + 1}/{len(chunks)} chunks...")
            
            print(f"[DocumentProcessor] All chunks stored. Updating document status to 'ready'...")
            # Update document status
            self.supabase.table('teacher_documents').update({
                'status': 'ready',
                'metadata': {
                    **document.get('metadata', {}),
                    'chunk_count': len(chunk_ids),
                    'processed_at': 'now()'
                }
            }).eq('document_id', document_id).execute()
            print(f"[DocumentProcessor] Document {document_id} marked as 'ready' with {len(chunk_ids)} chunks")
            
            return {
                'success': True,
                'chunk_count': len(chunk_ids),
                'document_id': document_id
            }
            
        except Exception as e:
            # Update status to failed
            try:
                self.supabase.table('teacher_documents').update({
                    'status': 'failed',
                    'metadata': {
                        **(document.get('metadata') or {}),
                        'error': teacher_message(e)
                    }
                }).eq('document_id', document_id).execute()
            except Exception as update_error:
                print(f"[DocumentProcessor] Could not mark {document_id} as failed: {update_error}")
            
            raise
    
    async def _extract_text_from_file(self, file_url: str, file_type: Optional[str]) -> str:
        """
        Extract text from file based on type.
        Downloads file from URL if needed, then extracts text.
        
        Args:
            file_url: URL or path to file
            file_type: MIME type of file
            
        Returns:
            Extracted text
        """
        # Download file if it's a URL
        file_content = None
        if file_url.startswith('http://') or file_url.startswith('https://'):
            async with httpx.AsyncClient(timeout=60) as client:
                response = await client.get(file_url)
                response.raise_for_status()
                file_content = response.content
        elif file_url.startswith('/') or file_url.startswith('./'):
            # Local file
            try:
                with open(file_url, 'rb') as f:
                    file_content = f.read()
            except Exception as e:
                raise ValueError(f"Could not read local file: {e}")
        else:
            raise ValueError(f"Unsupported file path format: {file_url}")
        
        if not file_content:
            raise ValueError("Could not retrieve file content")
        
        text = self._read_text(file_content, file_url.lower(), file_type)
        # Maths fonts in PDFs can produce characters that the database refuses to store
        return text.replace('\x00', ' ').encode('utf-8', 'ignore').decode('utf-8')
    
    def _read_text(self, file_content: bytes, file_url: str, file_type: Optional[str]) -> str:
        """Read the text out of a file, going by its type or its (lowercase) name."""
        if file_type == 'text/plain' or file_url.endswith('.txt'):
            try:
                return file_content.decode('utf-8')
            except UnicodeDecodeError:
                try:
                    return file_content.decode('latin-1')
                except:
                    return file_content.decode('utf-8', errors='ignore')
        
        elif file_type == 'application/pdf' or file_url.endswith('.pdf'):
            if not PDF_AVAILABLE:
                raise ValueError("PDF extraction library not installed. Install with: pip install pypdf")
            
            import io
            pdf_file = io.BytesIO(file_content)
            pdf_reader = pypdf.PdfReader(pdf_file)
            if pdf_reader.is_encrypted and not pdf_reader.decrypt(''):
                raise DocumentProblem("This PDF is locked with a password. Please upload a copy without one.")
            
            text_parts = []
            for page_num, page in enumerate(pdf_reader.pages):
                try:
                    text = page.extract_text()
                    if text.strip():
                        text_parts.append(f"\n--- Page {page_num + 1} ---\n{text}")
                except Exception as e:
                    print(f"Warning: Could not extract text from page {page_num + 1}: {e}")
                    continue
            
            return "\n".join(text_parts) if text_parts else ""
        
        elif file_type == 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' or file_url.endswith('.docx'):
            if not DOCX_AVAILABLE:
                raise ValueError("DOCX extraction library not installed. Install with: pip install python-docx")
            
            import io
            docx_file = io.BytesIO(file_content)
            doc = DocxDocument(docx_file)
            
            text_parts = []
            for para in doc.paragraphs:
                if para.text.strip():
                    text_parts.append(para.text)
            
            # Also extract text from tables
            for table in doc.tables:
                for row in table.rows:
                    row_text = " | ".join(cell.text.strip() for cell in row.cells if cell.text.strip())
                    if row_text:
                        text_parts.append(row_text)
            
            return "\n\n".join(text_parts) if text_parts else ""
        
        else:
            print(f"[DocumentProcessor] Unsupported file type: {file_type}")
            raise DocumentProblem("We can't read this kind of file. Please save it as a PDF or .docx and upload that.")
    
    def _detect_formulas(self, text: str) -> bool:
        """Detect if text contains mathematical formulas."""
        formula_indicators = [
            '=', '^', '_', '\\frac', '\\sqrt', '\\sum',
            '∫', '∂', 'lim', '→', '∈', '∀', '∃', '$'
        ]
        return any(indicator in text for indicator in formula_indicators)

