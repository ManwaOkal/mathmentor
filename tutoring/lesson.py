"""
The parts of a chat lesson that go beyond text: the teacher's lesson plan, the
step the student is on, graphs, and quick answer choices.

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
AFTER YOUR REPLY, add one block in exactly this form. The student never sees it, so never mention it:
```lesson
{{"step": {example_step}, "graph": null, "choices": null}}
```
- {step_rule}
- "graph": null, unless a picture of a function would help right now. Then use {{"fn": "x^2", "from": 0, "to": 3}}. Write fn in terms of x with + - * / ^ and parentheses, and only these functions: sin cos tan exp ln log sqrt abs. You may add "shade": [0, 2] to shade the area between the curve and the x-axis, "strips": 6 to estimate the shaded area with that many right-hand strips, and "show_total": true to print the total of the strips. Leave "show_total" out if you are asking the student for it.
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
    return cleaned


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
        'choices': clean_choices(data.get('choices')),
    }


def clamp_step(step: Optional[int], plan: Optional[Dict[str, Any]]) -> int:
    """The student's step as an index into the plan, whatever the browser sent."""
    if not plan or step is None:
        return 0
    return max(0, min(step, len(plan['steps'])))
