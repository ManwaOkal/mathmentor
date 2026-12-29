"""
The parts of a chat lesson that go beyond text: the teacher's lesson plan, the
step the student is on, graphs, diagrams, and quick answer choices.

The tutor model adds these after its reply, in a fenced block. Everything in
that block is checked here before it reaches a student. If it is missing or
malformed the reply still works, as plain text.
"""
import json
import math
import re
from typing import Any, Dict, List, Optional, Tuple

MAX_STEPS = 6
MAX_STEP_LENGTH = 80
MAX_CHOICES = 4
MAX_CHOICE_LENGTH = 40
MAX_CURVES = 3

FUNCTIONS = {'sin', 'cos', 'tan', 'exp', 'ln', 'log', 'sqrt', 'abs'}
CONSTANTS = {'x', 'e', 'pi'}

_BLOCK = re.compile(r'```[ \t]*lesson\b(.*?)(?:```|\Z)', re.DOTALL | re.IGNORECASE)
_LIST_MARKER = re.compile(r'^\s*(?:step\s*)?(?:\d+\s*[.):]|[-*•])\s*', re.IGNORECASE)


# ---------- The plan ----------

def clean_steps(steps: Any) -> List[str]:
    """Tidy a list of plan steps: no blanks, no list numbers, sensible lengths."""
    if not isinstance(steps, list):
        return []
    cleaned = []
    for step in steps:
        if not isinstance(step, str):
            continue
        text = ' '.join(_LIST_MARKER.sub('', step).split())
        if text:
            cleaned.append(text[:MAX_STEP_LENGTH].rstrip())
    return cleaned[:MAX_STEPS]


def make_plan(steps: Any, by_teacher: bool) -> Optional[Dict[str, Any]]:
    """The plan as stored in an activity's settings, or None if it has no steps."""
    cleaned = clean_steps(steps)
    if not cleaned:
        return None
    return {'steps': cleaned, 'author': 'teacher' if by_teacher else 'mathmentor'}


def read_plan(settings: Any) -> Optional[Dict[str, Any]]:
    """The plan from an activity's settings, or None if it has none."""
    if isinstance(settings, str):
        try:
            settings = json.loads(settings)
        except ValueError:
            return None
    plan = settings.get('lesson_plan') if isinstance(settings, dict) else None
    if not isinstance(plan, dict):
        return None
    return make_plan(plan.get('steps'), by_teacher=plan.get('author') == 'teacher')


def draft_plan(generator: Any, topic: str, description: Optional[str], difficulty: str, notes: str = '') -> Optional[Dict[str, Any]]:
    """Draft a plan from the teacher's own instructions and notes, for lessons without one."""
    instructions = f'\nThe teacher\'s instructions: {description}' if description else ''
    if notes:
        instructions += f'\n\nThe teacher\'s notes, which the lesson must be taught from:\n<notes>\n{notes}\n</notes>'
    prompt = f"""Write the lesson plan for a one-to-one math lesson.

Topic: {topic}
Level: {difficulty}{instructions}

Write 3 to 5 steps, in teaching order. Each step is a short instruction of at most 6 words, such as "Estimate the area with strips". Stay within the teacher's instructions{' and notes' if notes else ''}. Use plain words, with no LaTeX and no $ signs.
Reply with the steps only, one per line."""
    try:
        reply = generator.generate_response(prompt=prompt, max_tokens=150)
    except Exception as error:
        print(f"Could not draft a lesson plan: {error}")
        return None
    return make_plan((reply or '').replace('$', '').splitlines(), by_teacher=False)


# ---------- What the tutor is asked for ----------

def lesson_instructions(plan: Optional[Dict[str, Any]], current_step: int) -> str:
    """Prompt text asking the tutor to follow the plan and add the lesson block."""
    if plan:
        steps = plan['steps']
        numbered = '\n'.join(f'{number}. {step}' for number, step in enumerate(steps, start=1))
        whose = "THE TEACHER'S LESSON PLAN" if plan['author'] == 'teacher' else 'THE LESSON PLAN'
        where = (
            f'The student is on step {current_step + 1}: "{steps[current_step]}".'
            if current_step < len(steps)
            else 'The student has finished every step. Help them review.'
        )
        plan_text = f"""{whose} (follow it in order):
{numbered}

{where} Teach only this step. Answer the student's questions first, even if they jump ahead, then come back to the plan. Move on once the student has shown they understand the step.
"""
        step_rule = f'"step": the step the student is on after your reply, as a number. Use {len(steps) + 1} once they have finished step {len(steps)}.'
        example_step = str(min(current_step + 1, len(steps)))
    else:
        plan_text = ''
        step_rule = '"step": always null.'
        example_step = 'null'

    return f"""

{plan_text}
IF THE STUDENT IS LOST (they say they don't understand, are a beginner, or don't know the symbols), this comes before every other rule about length, style and level:
- Go back to the simplest idea and start from one everyday example with small numbers.
- Say what each symbol means in plain words, and how to read it aloud, before you use it.
- Teach one new idea in this reply. Leave the harder ideas for later replies, and don't mention them yet.
- Use short sentences, up to 6 of them, and end with one easy question about what you just explained.

IF THE LESSON IS ABOUT PROGRAMMING OR AI, teach it through code:
- Show short, complete examples in ```python blocks of up to 25 lines. Code does not count towards the length limit. Explain the lines that matter, not every line.
- Give the student something small to write next, and let them try before you show an answer.
- When they paste code, read it closely. Say what works, then point to the one problem that matters most, by quoting its line, and let them fix it.
- You cannot run code. Never say you ran it, and ask for the output or the error instead. If you are not sure that a library has a function, say so and send them to its documentation.

PICTURES: you can draw glowing pictures that move, but most replies need none, so leave "graph" and "diagram" null by default. Draw one when the student asks for a picture, drawing, diagram or graph, or when the idea is hard to follow in words alone and seeing it would clear it up. Unless they ask, don't draw in two replies in a row or repeat a picture they have just seen. A picture appears right after your reply, so say what to look at in it, such as "Watch the point climb. The curve goes up, so its slope is positive (+)." Never make a picture out of arrows or characters in the reply itself.

AFTER YOUR REPLY, add one block in exactly this form. The student never sees it, so never mention it:
```lesson
{{"step": {example_step}, "graph": null, "diagram": null, "choices": null}}
```
- {step_rule}
- "graph": null, or the graph of a function, as {{"fn": "x^2", "from": 0, "to": 3}}. Write fn in terms of x with + - * / ^ and parentheses, and only these functions: sin cos tan exp ln log sqrt abs. You may add "shade": [0, 2] to shade the area between the curve and the x-axis, "strips": 6 to estimate the shaded area with that many right-hand strips, and "show_total": true to print the total of the strips. Leave "show_total" out if you are asking the student for it. To compare curves, add "label": "before" to name this one and "also": [{{"fn": "x^2 + 1", "label": "after"}}] for up to 2 more. A bell curve centered at 1 is exp(-(x-1)^2). Add "move": "slope" to send a point along the curve that says whether it is going up (slope +), flat (slope 0) or going down (slope −). Leave it out if you are asking the student for that sign.
- "diagram": null, or one of these pictures. All labels are short plain text without LaTeX, and symbols such as θ are fine.
  Steps joined by arrows, 2 to 5 boxes: {{"type": "flow", "boxes": ["What we believe first", "See the data", "What we believe now"]}}
  Bar chart, 2 to 10 bars, no negative values: {{"type": "bars", "title": "Chance of each number of heads", "labels": ["0", "1", "2"], "values": [0.25, 0.5, 0.25]}}
  Number line: {{"type": "line", "from": -5, "to": 5, "marks": [{{"at": 2, "label": "x"}}], "shade": [2, 5]}}
  Shape drawn to scale, with a "circle" if you need one: {{"type": "shape", "points": {{"A": [0, 0], "B": [4, 0], "C": [0, 3]}}, "sides": [["A", "B", "4"], ["A", "C", "3"], ["B", "C", "5"]], "right_angle": "A", "circle": {{"center": "A", "radius": 2}}}}
  Solid made by spinning a curve around the x-axis: {{"type": "solid", "fn": "sqrt(x)", "from": 0, "to": 4}}. Add "disks": 8 to build it from that many disks instead, up to 40, and "show_total": true to print their total volume.
- "choices": null, unless your reply ends with a question that has a short answer. Then give 2 to 4 possible answers in plain text without LaTeX, such as ["4", "8/3", "8"]. Exactly one must be correct, and the others should be likely mistakes. Do not say which one is correct."""


# ---------- What the tutor sends back ----------

def _is_expression(text: Any) -> bool:
    """True if the text only contains things the graph knows how to draw."""
    if not isinstance(text, str) or not 0 < len(text) <= 120 or 'x' not in text:
        return False
    if not re.fullmatch(r'[0-9a-z+\-*/^(). ]+', text):
        return False
    return all(word in FUNCTIONS or word in CONSTANTS for word in re.findall(r'[a-z]+', text))


def _number(value: Any) -> Optional[float]:
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        return None
    return value if math.isfinite(value) and abs(value) <= 1e6 else None


def clean_graph(graph: Any) -> Optional[Dict[str, Any]]:
    """Check a graph from the tutor. Returns None unless it can be drawn."""
    if not isinstance(graph, dict) or not _is_expression(graph.get('fn')):
        return None
    start, end = _number(graph.get('from')), _number(graph.get('to'))
    if start is None or end is None or end <= start:
        return None
    cleaned: Dict[str, Any] = {'fn': graph['fn'].strip(), 'from': start, 'to': end}

    shade = graph.get('shade')
    if isinstance(shade, list) and len(shade) == 2:
        left, right = _number(shade[0]), _number(shade[1])
        if left is not None and right is not None and start <= left < right <= end:
            cleaned['shade'] = [left, right]

    strips = _number(graph.get('strips'))
    if strips is not None and strips == int(strips) and 1 <= strips <= 60:
        cleaned['strips'] = int(strips)
        if graph.get('show_total') is True:
            cleaned['show_total'] = True

    label = _label(graph.get('label'))
    if label:
        cleaned['label'] = label
    also = []
    for curve in _list(graph.get('also')):
        if isinstance(curve, dict) and _is_expression(curve.get('fn')):
            name = _label(curve.get('label'))
            also.append({'fn': curve['fn'].strip(), **({'label': name} if name else {})})
    if also:
        cleaned['also'] = also[:MAX_CURVES - 1]
    if graph.get('move') == 'slope':
        cleaned['move'] = 'slope'
    return cleaned


def _list(value: Any) -> list:
    return value if isinstance(value, list) else []


def _label(value: Any, longest: int = 40) -> Optional[str]:
    """Short plain text to write on a picture, or None if it can't be shown."""
    if isinstance(value, bool) or not isinstance(value, (str, int, float)):
        return None
    text = ' '.join(str(value).replace('$', '').split())
    return text if text and len(text) <= longest and '\\' not in text else None


def _range(value: Any, start: float, end: float) -> Optional[List[float]]:
    left, right = [_number(part) for part in value] if isinstance(value, list) and len(value) == 2 else (None, None)
    return [left, right] if left is not None and right is not None and start <= left < right <= end else None


def _clean_flow(diagram: Dict[str, Any]) -> Optional[Dict[str, Any]]:
    boxes = [_label(box, 60) for box in _list(diagram.get('boxes'))]
    return {'boxes': boxes} if 2 <= len(boxes) <= 5 and all(boxes) else None


def _clean_bars(diagram: Dict[str, Any]) -> Optional[Dict[str, Any]]:
    labels = [_label(label, 16) for label in _list(diagram.get('labels'))]
    values = [_number(value) for value in _list(diagram.get('values'))]
    if not 2 <= len(labels) == len(values) <= 10 or not all(labels) or any(value is None or value < 0 for value in values) or not any(values):
        return None
    title = _label(diagram.get('title'), 80)
    return {'labels': labels, 'values': values, **({'title': title} if title else {})}


def _clean_line(diagram: Dict[str, Any]) -> Optional[Dict[str, Any]]:
    start, end = _number(diagram.get('from')), _number(diagram.get('to'))
    if start is None or end is None or end <= start:
        return None
    marks = []
    for mark in _list(diagram.get('marks')):
        at = _number(mark.get('at')) if isinstance(mark, dict) else None
        if at is not None and start <= at <= end:
            label = _label(mark.get('label'), 24)
            marks.append({'at': at, **({'label': label} if label else {})})
    shade = _range(diagram.get('shade'), start, end)
    if not marks and not shade:
        return None
    return {'from': start, 'to': end, **({'marks': marks[:6]} if marks else {}), **({'shade': shade} if shade else {})}


def _clean_shape(diagram: Dict[str, Any]) -> Optional[Dict[str, Any]]:
    points = {}
    for name, place in (diagram.get('points') if isinstance(diagram.get('points'), dict) else {}).items():
        spot = [_number(part) for part in _list(place)]
        if _label(name, 3) != name or len(spot) != 2 or None in spot:
            return None
        points[name] = spot
    sides = []
    for side in _list(diagram.get('sides')):
        if not isinstance(side, list) or len(side) not in (2, 3) or not all(isinstance(end, str) and end in points for end in side[:2]) or points[side[0]] == points[side[1]]:
            return None
        label = _label(side[2], 16) if len(side) == 3 else None
        sides.append({'ends': side[:2], **({'label': label} if label else {})})
    if not 1 <= len(points) <= 8 or len(sides) > 16:
        return None
    cleaned: Dict[str, Any] = {'points': points, **({'sides': sides} if sides else {})}

    circle = diagram.get('circle')
    if isinstance(circle, dict) and isinstance(circle.get('center'), str) and circle['center'] in points:
        radius = _number(circle.get('radius'))
        if radius is not None and radius > 0:
            cleaned['circle'] = {'center': circle['center'], 'radius': radius}
    if not sides and 'circle' not in cleaned:
        return None
    corner = diagram.get('right_angle')
    if isinstance(corner, str) and corner in points:
        cleaned['right_angle'] = corner
    return cleaned


def _clean_solid(diagram: Dict[str, Any]) -> Optional[Dict[str, Any]]:
    start, end = _number(diagram.get('from')), _number(diagram.get('to'))
    if not _is_expression(diagram.get('fn')) or start is None or end is None or end <= start:
        return None
    cleaned: Dict[str, Any] = {'fn': diagram['fn'].strip(), 'from': start, 'to': end}
    disks = _number(diagram.get('disks'))
    if disks is not None and disks == int(disks) and 1 <= disks <= 40:
        cleaned['disks'] = int(disks)
        if diagram.get('show_total') is True:
            cleaned['show_total'] = True
    return cleaned


_DIAGRAMS = {'flow': _clean_flow, 'bars': _clean_bars, 'line': _clean_line, 'shape': _clean_shape, 'solid': _clean_solid}


def clean_diagram(diagram: Any) -> Optional[Dict[str, Any]]:
    """Check a diagram from the tutor. Returns None unless it can be drawn."""
    kind = diagram.get('type') if isinstance(diagram, dict) else None
    cleaned = _DIAGRAMS[kind](diagram) if isinstance(kind, str) and kind in _DIAGRAMS else None
    return {'type': kind, **cleaned} if cleaned else None


def clean_choices(choices: Any) -> Optional[List[str]]:
    """Check quick answers from the tutor. Returns None unless there are at least two."""
    if not isinstance(choices, list):
        return None
    cleaned: List[str] = []
    for choice in choices:
        if isinstance(choice, bool) or not isinstance(choice, (str, int, float)):
            continue
        text = ' '.join(str(choice).replace('$', '').split())
        if text and len(text) <= MAX_CHOICE_LENGTH and '\\' not in text and text not in cleaned:
            cleaned.append(text)
    return cleaned[:MAX_CHOICES] if len(cleaned) >= 2 else None


def split_reply(reply: str, plan: Optional[Dict[str, Any]], current_step: int) -> Tuple[str, Dict[str, Any]]:
    """
    Separate the tutor's words from the lesson block.

    The step only ever moves forward, one step at a time, so a stray answer
    from the model cannot skip part of the teacher's plan.
    """
    reply = reply or ''
    match = _BLOCK.search(reply)
    text = (reply[:match.start()] + reply[match.end():]).strip() if match else reply.strip()

    data: Any = None
    if match:
        found = re.search(r'\{.*\}', match.group(1), re.DOTALL)
        try:
            data = json.loads(found.group(0)) if found else None
        except ValueError:
            data = None
    if not isinstance(data, dict):
        data = {}

    step = None
    if plan:
        step = current_step
        proposed = _number(data.get('step'))
        if proposed is not None and proposed - 1 > current_step:
            step = min(current_step + 1, len(plan['steps']))

    return text, {
        'lesson_step': step,
        'graph': clean_graph(data.get('graph')),
        'diagram': clean_diagram(data.get('diagram')),
        'choices': clean_choices(data.get('choices')),
    }


def clamp_step(step: Optional[int], plan: Optional[Dict[str, Any]]) -> int:
    """The student's step as an index into the plan, whatever the browser sent."""
    if not plan or step is None:
        return 0
    return max(0, min(step, len(plan['steps'])))
