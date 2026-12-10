"""
Build Lab API. Every endpoint needs a logged-in user (token or session) unless marked AllowAny.
Who may do what is decided in workflow.py; the JSON shapes are in convert.py.
"""
from datetime import timedelta

from django.contrib.auth import authenticate
from django.db.models import Q
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django.utils.dateparse import parse_date
from django.utils.text import slugify
from rest_framework import status as http
from rest_framework.authtoken.models import Token
from rest_framework.decorators import api_view, permission_classes
from django.core.exceptions import ValidationError as DjangoValidationError
from django.core.validators import URLValidator
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.permissions import AllowAny
from rest_framework.response import Response

from .convert import event_json, projects_json, sprint_json, submission_json, task_json, user_json
from .models import Priority, Project, Review, Role, Sprint, Status, Task, TaskEvent, Team, User
from .records import record_assignment, record_review, record_submission
from .workflow import START_STATUSES, check_transition, is_admin, is_mentor_of, visible_projects, visible_sprints, visible_tasks

TAGS = ['Frontend', 'Backend', 'Database', 'Docs', 'DevOps', 'Testing']


def bad_request(errors):
    """400 with {field: [message]} so the form can show each message next to its field."""
    return Response({k: [v] for k, v in errors.items()}, status=http.HTTP_400_BAD_REQUEST)


# ---------------------------------------------------------------- auth

@api_view(['POST'])
@permission_classes([AllowAny])
def login(request):
    login_name = (request.data.get('username') or '').strip()
    if '@' in login_name:  # allow the college email too
        found = User.objects.filter(email__iexact=login_name).first()
        login_name = found.username if found else login_name
    user = authenticate(username=login_name, password=request.data.get('password', ''))
    if not user:
        return Response({'detail': 'Wrong username or password.'}, status=http.HTTP_400_BAD_REQUEST)
    token, _ = Token.objects.get_or_create(user=user)
    return Response({'token': token.key, 'user': user_json(user)})


@api_view(['POST'])
def logout(request):
    Token.objects.filter(user=request.user).delete()
    return Response(status=http.HTTP_204_NO_CONTENT)


@api_view(['GET'])
def me(request):
    return Response(user_json(request.user))


# ---------------------------------------------------------------- users

@api_view(['GET', 'POST'])
def users(request):
    if request.method == 'GET':
        qs = User.objects.filter(is_active=True).order_by('role', 'first_name')
        if request.query_params.get('role'):
            qs = qs.filter(role=request.query_params['role'])
        if request.query_params.get('team'):
            qs = qs.filter(team_id=request.query_params['team'])
        return Response([user_json(u) for u in qs])

    # POST: admin adds a student, mentor or admin.
    if not is_admin(request.user):
        raise PermissionDenied('Only an admin can add people.')
    d = request.data
    errors = {}
    username = (d.get('username') or '').strip().lower()
    name = (d.get('name') or '').strip()
    role = d.get('role') or Role.STUDENT
    if not username or not username.replace('.', '').replace('_', '').isalnum():
        errors['username'] = 'Use letters, numbers, dots or underscores.'
    elif User.objects.filter(username=username).exists():
        errors['username'] = 'That username is taken.'
    if not name:
        errors['name'] = 'Enter their name.'
    if role not in Role.values:
        errors['role'] = 'Pick admin, mentor or student.'
    if len(d.get('password') or '') < 8:
        errors['password'] = 'Use at least 8 characters.'
    team = None
    if role == Role.STUDENT and d.get('teamId'):
        team = Team.objects.filter(pk=d['teamId']).first()
        if not team:
            errors['teamId'] = 'That project does not exist.'
    if errors:
        return bad_request(errors)
    first, _, last = name.partition(' ')
    user = User.objects.create_user(
        username=username, password=d['password'], email=(d.get('email') or '').strip(),
        first_name=first, last_name=last, role=role, title=(d.get('title') or '').strip(),
        team=team, avatar_color=User.objects.count() % 6 + 1,
    )
    return Response(user_json(user), status=http.HTTP_201_CREATED)


@api_view(['PATCH'])
def user_detail(request, username):
    if not is_admin(request.user):
        raise PermissionDenied('Only an admin can change roles.')
    user = get_object_or_404(User, username=username)
    d = request.data
    if 'role' in d:
        if user == request.user:
            raise PermissionDenied("You can't change your own role.")
        if d['role'] not in Role.values:
            return bad_request({'role': 'Pick admin, mentor or student.'})
        user.role = d['role']
        if user.role != Role.STUDENT:
            user.team = None
        if user.role != Role.MENTOR:
            Team.objects.filter(mentor=user).update(mentor=None)  # their teams need a new mentor
    if 'teamId' in d:
        user.team = Team.objects.filter(pk=d['teamId']).first() if d['teamId'] else None
    if 'title' in d:
        user.title = d['title'] or ''
    user.save()
    return Response(user_json(user))


# ---------------------------------------------------------------- projects

PROJECT_COLORS = ['var(--accent)', 'var(--status-completed)', 'var(--status-review)', 'var(--status-progress)', 'var(--status-blocked)']


@api_view(['GET', 'POST'])
def projects(request):
    if request.method == 'GET':
        qs = visible_projects(request.user).select_related('team__mentor')
        if request.query_params.get('mentor'):
            qs = qs.filter(team__mentor__username=request.query_params['mentor'])
        return Response(projects_json(qs))

    # POST: an admin creates a project (one team). The short id is made from the name.
    if not is_admin(request.user):
        raise PermissionDenied('Only an admin can create projects.')
    d = request.data
    errors = {}
    name = (d.get('name') or '').strip()
    team_name = (d.get('teamName') or '').strip() or name
    if not name:
        errors['name'] = 'Give the project a name.'
    elif len(name) > 120:
        errors['name'] = 'Keep the name under 120 characters.'
    elif Project.objects.filter(name__iexact=name).exists():
        errors['name'] = 'There is already a project with this name.'
    if len(team_name) > 60:
        errors['teamName'] = 'Keep the team name under 60 characters.'
    mentor = None
    if d.get('mentorId'):
        mentor = User.objects.filter(username=d['mentorId'], role=Role.MENTOR).first()
        if not mentor:
            errors['mentorId'] = 'Pick a mentor.'
    color = d.get('color') or PROJECT_COLORS[Project.objects.count() % len(PROJECT_COLORS)]
    if color not in PROJECT_COLORS:
        errors['color'] = 'Pick one of the colours.'
    if errors:
        return bad_request(errors)

    base = slugify(team_name or name)[:40] or 'project'
    pid, n = base, 2
    while Project.objects.filter(pk=pid).exists() or Team.objects.filter(pk=pid).exists():
        pid, n = f'{base}-{n}', n + 1
    team = Team.objects.create(id=pid, name=team_name, mentor=mentor)
    project = Project.objects.create(id=pid, name=name, team=team, description=(d.get('description') or '').strip(), color=color)
    return Response(projects_json([project])[0], status=http.HTTP_201_CREATED)


@api_view(['GET', 'PATCH'])
def project_detail(request, pk):
    project = get_object_or_404(visible_projects(request.user).select_related('team__mentor'), pk=pk)
    if request.method == 'PATCH':
        d = request.data
        if 'mentorId' in d:
            if not is_admin(request.user):
                raise PermissionDenied('Only an admin assigns mentors.')
            mentor = User.objects.filter(username=d['mentorId'], role=Role.MENTOR).first() if d['mentorId'] else None
            if d['mentorId'] and not mentor:
                return bad_request({'mentorId': 'Pick a mentor.'})
            project.team.mentor = mentor
            project.team.save()
        if 'description' in d:
            if not is_mentor_of(request.user, project):
                raise PermissionDenied("Only the project's mentor can edit it.")
            project.description = d['description'] or ''
        project.save()
    return Response(projects_json([project])[0])


# ---------------------------------------------------------------- sprints

def _sprint_values(d, errors, sprint=None):
    name = (d.get('name') if 'name' in d else getattr(sprint, 'name', '')) or ''
    start = parse_date(d['startDate']) if d.get('startDate') else getattr(sprint, 'start_date', None)
    end = parse_date(d['endDate']) if d.get('endDate') else getattr(sprint, 'end_date', None)
    if not name.strip():
        errors['name'] = 'Give the sprint a name.'
    if not start:
        errors['startDate'] = 'Pick a start date.'
    if not end:
        errors['endDate'] = 'Pick an end date.'
    elif start and end < start:
        errors['endDate'] = 'The end date must be after the start date.'
    if d.get('status') and d['status'] not in Sprint.State.values:
        errors['status'] = 'Pick planned, active or completed.'
    return name.strip(), start, end


def _activate(sprint):
    """One active sprint per project: starting one completes the other."""
    if sprint.status == Sprint.State.ACTIVE:
        Sprint.objects.filter(project=sprint.project, status=Sprint.State.ACTIVE).exclude(pk=sprint.pk).update(status=Sprint.State.COMPLETED)


@api_view(['GET', 'POST'])
def sprints(request):
    if request.method == 'GET':
        qs = visible_sprints(request.user)
        if request.query_params.get('project'):
            qs = qs.filter(project_id__in=request.query_params['project'].split(','))
        return Response([sprint_json(s) for s in qs])

    d = request.data
    project = get_object_or_404(visible_projects(request.user), pk=d.get('projectId'))
    if not is_mentor_of(request.user, project):
        raise PermissionDenied("Only the project's mentor can plan sprints.")
    errors = {}
    name, start, end = _sprint_values(d, errors)
    if errors:
        return bad_request(errors)
    sprint = Sprint.objects.create(project=project, name=name, goal=(d.get('goal') or '').strip(), start_date=start,
                                   end_date=end, status=d.get('status') or Sprint.State.PLANNED)
    _activate(sprint)
    return Response(sprint_json(sprint), status=http.HTTP_201_CREATED)


@api_view(['GET', 'PATCH'])
def sprint_detail(request, pk):
    sprint = get_object_or_404(visible_sprints(request.user), pk=pk)
    if request.method == 'PATCH':
        if not is_mentor_of(request.user, sprint.project):
            raise PermissionDenied("Only the project's mentor can change sprints.")
        d = request.data
        errors = {}
        sprint.name, sprint.start_date, sprint.end_date = _sprint_values(d, errors, sprint)
        if errors:
            return bad_request(errors)
        if 'goal' in d:
            sprint.goal = (d['goal'] or '').strip()
        if d.get('status'):
            sprint.status = d['status']
        sprint.save()
        _activate(sprint)
    return Response(sprint_json(sprint))


# ---------------------------------------------------------------- tasks

MENTOR_FIELDS = {'title', 'description', 'priority', 'dueDate', 'tag', 'sprintId', 'assigneeId'}
EDIT_FIELDS = {'title': 'title', 'description': 'description', 'priority': 'priority', 'dueDate': 'due_date', 'tag': 'tag', 'sprintId': 'sprint_id'}


def _apply_task_changes(task, d, user, creating=False):
    """Validate and apply request data to a task. Returns (errors, events_to_record)."""
    errors, events = {}, []
    note = (d.get('note') or '').strip()
    mentor = is_mentor_of(user, task.project)

    if not mentor and MENTOR_FIELDS & set(d):
        raise PermissionDenied('Only the mentor can edit, assign or plan tasks.')

    before = {f: getattr(task, attr) for f, attr in EDIT_FIELDS.items()}
    if 'title' in d or creating:
        title = (d.get('title') or '').strip()
        if not title:
            errors['title'] = 'Give the task a title.'
        elif len(title) > 120:
            errors['title'] = 'Keep the title under 120 characters.'
        task.title = title
    if 'description' in d:
        task.description = (d['description'] or '').strip()
    if 'priority' in d:
        if d['priority'] not in Priority.values:
            errors['priority'] = 'Pick high, medium or low.'
        task.priority = d['priority']
    if 'tag' in d:
        task.tag = d['tag'] or TAGS[0]
    if 'dueDate' in d:
        task.due_date = parse_date(d['dueDate']) if d['dueDate'] else None
        if d['dueDate'] and not task.due_date:
            errors['dueDate'] = 'Use a date like 2026-12-31.'
        elif creating and task.due_date and task.due_date < timezone.localdate():
            errors['dueDate'] = "The due date can't be in the past."
    if 'sprintId' in d:
        sprint = Sprint.objects.filter(pk=d['sprintId'], project=task.project).first() if d['sprintId'] else None
        if d['sprintId'] and not sprint:
            errors['sprintId'] = 'That sprint is not in this project.'
        task.sprint = sprint
    if 'assigneeId' in d:
        old = task.assignee
        new = User.objects.filter(username=d['assigneeId'], role=Role.STUDENT, team_id=task.project.team_id).first() if d['assigneeId'] else None
        if d['assigneeId'] and not new:
            errors['assigneeId'] = 'Pick a student from this team.'
        elif old != new:
            task.assignee = new
            events.append(dict(type=TaskEvent.Type.ASSIGNED, from_value=old.username if old else '', to_value=new.username if new else ''))

    new_status = d.get('status', task.status)
    old_status = Status.TODO if creating else task.status
    if not creating:
        # Who may make this move, and what it needs (feedback, a reason): workflow.py decides.
        check_transition(user, task, new_status, feedback=note, reason=(d.get('blockedReason') or note or ''))
    elif new_status not in START_STATUSES:
        errors['status'] = 'A new task starts as To do, In progress or Blocked.'
    if new_status == Status.BLOCKED:
        reason = (d.get('blockedReason') or note or task.blocked_reason or '').strip()
        if not reason:
            errors['blockedReason'] = 'Say what is blocking the task.'
        task.blocked_reason = reason
    else:
        task.blocked_reason = ''
    if new_status != task.status or creating:
        if new_status == Status.IN_REVIEW:
            task.submitted_at = timezone.now()
        if not creating:
            status_note = task.blocked_reason if new_status == Status.BLOCKED else note
            events.append(dict(type=TaskEvent.Type.STATUS, from_value=old_status, to_value=new_status, note=status_note))
        task.status = new_status

    if not creating:
        edited = [f for f, attr in EDIT_FIELDS.items() if f in d and getattr(task, attr) != before[f]]
        if edited:
            events.append(dict(type=TaskEvent.Type.EDITED, note=', '.join('sprint' if f == 'sprintId' else f for f in edited)))
    return errors, events


@api_view(['GET', 'POST'])
def tasks(request):
    if request.method == 'GET':
        qs = visible_tasks(request.user).select_related('assignee', 'created_by').prefetch_related('events__by')
        p = request.query_params
        if p.get('status'):
            qs = qs.filter(status=p['status'])
        if p.get('assignee'):
            qs = qs.filter(assignee__isnull=True) if p['assignee'] == 'unassigned' else qs.filter(assignee__username=p['assignee'])
        if p.get('priority'):
            qs = qs.filter(priority=p['priority'])
        if p.get('sprint'):
            qs = qs.filter(sprint_id=p['sprint'])
        if p.get('project'):
            qs = qs.filter(project_id=p['project'])
        if p.get('search'):
            q = p['search']
            qs = qs.filter(Q(title__icontains=q) | Q(id__icontains=q) | Q(description__icontains=q) | Q(tag__icontains=q))
        return Response([task_json(t) for t in qs])

    # POST: the mentor of the project creates a task.
    project = get_object_or_404(visible_projects(request.user), pk=request.data.get('projectId'))
    if not is_mentor_of(request.user, project):
        raise PermissionDenied("Only the project's mentor can create tasks.")
    task = Task(project=project, created_by=request.user)
    errors, events = _apply_task_changes(task, request.data, request.user, creating=True)
    if errors:
        return bad_request(errors)
    task.save()
    TaskEvent.objects.create(task=task, by=request.user, type=TaskEvent.Type.CREATED, to_value=task.status)
    _save_events(task, events, request.user)
    return Response(task_json(task), status=http.HTTP_201_CREATED)


@api_view(['GET', 'PATCH', 'DELETE'])
def task_detail(request, pk):
    # 404 (not 403) for tasks the user can't see, so ids don't leak.
    task = get_object_or_404(visible_tasks(request.user).select_related('project'), pk=pk)
    if request.method == 'GET':
        return Response(task_json(task))
    if request.method == 'DELETE':
        if not is_mentor_of(request.user, task.project):
            raise PermissionDenied("Only the project's mentor can delete tasks.")
        task.delete()
        return Response(status=http.HTTP_204_NO_CONTENT)

    errors, events = _apply_task_changes(task, request.data, request.user)
    if errors:
        return bad_request(errors)
    task.save()
    _save_events(task, events, request.user)
    return Response(task_json(task))


def _save_events(task, events, user):
    """Save history lines, plus the matching assignment, submission and review records."""
    for e in events:
        TaskEvent.objects.create(task=task, by=user, **e)
        if e['type'] == TaskEvent.Type.ASSIGNED:
            record_assignment(task, task.assignee, user)
        elif e['type'] == TaskEvent.Type.STATUS and e['to_value'] == Status.IN_REVIEW:
            record_submission(task, user, note=e.get('note', ''))
        elif e['type'] == TaskEvent.Type.STATUS and e['from_value'] == Status.IN_REVIEW:
            decision = Review.Decision.APPROVED if e['to_value'] == Status.COMPLETED else Review.Decision.RETURNED
            record_review(task, user, decision, feedback=e.get('note', ''))


def _task_for(request, pk):
    # 404 (not 403) for tasks the user can't see, so ids don't leak.
    return get_object_or_404(visible_tasks(request.user).select_related('project__team', 'assignee'), pk=pk)


@api_view(['POST'])
def task_assign(request, pk):
    """Mentor gives the task to a student of the team, or unassigns it (studentId null)."""
    task = _task_for(request, pk)
    if not is_mentor_of(request.user, task.project):
        raise PermissionDenied("Only the project's mentor can assign tasks.")
    sid = request.data.get('studentId')
    student = None
    if sid:
        student = User.objects.filter(username=sid, role=Role.STUDENT, team_id=task.project.team_id).first()
        if not student:
            return bad_request({'studentId': 'Pick a student from this team.'})
    if student != task.assignee:
        old = task.assignee
        task.assignee = student
        task.save()
        TaskEvent.objects.create(task=task, by=request.user, type=TaskEvent.Type.ASSIGNED,
                                 from_value=old.username if old else '', to_value=student.username if student else '')
        record_assignment(task, student, request.user, note=(request.data.get('note') or '').strip())
    return Response(task_json(task))


@api_view(['POST'])
def task_submit(request, pk):
    """The assigned student sends the task for review, with an optional note and link."""
    task = _task_for(request, pk)
    if task.assignee_id != request.user.pk:
        raise PermissionDenied('Only the student this task is assigned to can submit it.')
    note = (request.data.get('note') or '').strip()
    link = (request.data.get('link') or '').strip()
    if link:
        try:
            URLValidator()(link)
        except DjangoValidationError:
            return bad_request({'link': 'Use a full web address, starting with https://'})
    check_transition(request.user, task, Status.IN_REVIEW)
    old = task.status
    task.status = Status.IN_REVIEW
    task.submitted_at = timezone.now()
    task.blocked_reason = ''
    task.save()
    TaskEvent.objects.create(task=task, by=request.user, type=TaskEvent.Type.STATUS, from_value=old, to_value=Status.IN_REVIEW, note=note)
    submission = record_submission(task, request.user, note=note, link=link)
    return Response({'submission': submission_json(submission), 'task': task_json(task)}, status=http.HTTP_201_CREATED)


@api_view(['POST'])
def task_review(request, pk):
    """The mentor approves the submitted work, or returns it with feedback."""
    task = _task_for(request, pk)
    if not is_mentor_of(request.user, task.project):
        raise PermissionDenied("Only the project's mentor can review this task.")
    decision = request.data.get('decision')
    if decision not in Review.Decision.values:
        return bad_request({'decision': 'Choose approved or returned.'})
    if task.status != Status.IN_REVIEW:
        return bad_request({'status': f"This task isn't waiting for review (it is {Status(task.status).label})."})
    feedback = (request.data.get('feedback') or '').strip()
    new_status = Status.COMPLETED if decision == Review.Decision.APPROVED else Status.IN_PROGRESS
    check_transition(request.user, task, new_status, feedback=feedback)
    task.status = new_status
    task.save()
    TaskEvent.objects.create(task=task, by=request.user, type=TaskEvent.Type.STATUS, from_value=Status.IN_REVIEW, to_value=new_status, note=feedback)
    review = record_review(task, request.user, decision, feedback)
    data = submission_json(review.submission)
    return Response({'review': {**data['review'], 'attempt': data['attempt']}, 'task': task_json(task)}, status=http.HTTP_201_CREATED)


@api_view(['GET'])
def task_submissions(request, pk):
    """Every submission of the task, oldest first, each with its review (mentor, assigned student, admin)."""
    task = _task_for(request, pk)
    subs = task.submissions.select_related('student', 'review__reviewer')
    return Response([submission_json(s) for s in subs])


# ---------------------------------------------------------------- overview and member details

@api_view(['GET'])
def overview(request):
    if not is_admin(request.user):
        raise PermissionDenied('Only an admin can see the overview.')
    projects = Project.objects.select_related('team__mentor')
    mentors = {p.pk: p.team.mentor for p in projects}
    data = projects_json(projects)
    for p in data:
        m = mentors[p['id']]
        p['mentor'] = user_json(m) if m else None
    today = timezone.localdate()
    return Response({
        'batch': 'Final-year projects, 2026-27 batch, Department of Computer Science',
        'dateRange': f'{_day(today - timedelta(days=7))} – {_day(today)} {today.year}',
        'reviewDate': (today + timedelta(days=21)).isoformat(),
        'behindThreshold': 20,
        'projects': data,
    })


@api_view(['GET'])
def member_detail(request, username):
    student = get_object_or_404(User, username=username, role=Role.STUDENT)
    project = getattr(student.team, 'project', None) if student.team else None
    if not (is_admin(request.user) or (project and is_mentor_of(request.user, project))):
        raise PermissionDenied("Only the student's mentor or an admin can see this.")
    their_tasks = list(Task.objects.filter(assignee=student).prefetch_related('events'))
    counts = {s: sum(t.status == s for t in their_tasks) for s in Status.values}
    done_days = []
    for t in their_tasks:
        finished = next((e.at for e in t.events.all() if e.to_value == Status.COMPLETED), None)
        if finished:
            done_days.append((finished - t.created_at).days)
    returns = TaskEvent.objects.filter(task__assignee=student, from_value=Status.IN_REVIEW, to_value=Status.IN_PROGRESS).count()
    recent = TaskEvent.objects.filter(task__assignee=student).select_related('task', 'by').order_by('-at')[:8]
    return Response({
        'member': {
            'id': student.username,
            'username': student.username,
            'name': student.name,
            'role': f'Team member, {student.title.lower()}' if student.title else 'Team member',
            'team': f'{project.name} team' if project else 'No team',
            'mentor': project.team.mentor.name if project and project.team.mentor else 'Not assigned',
            'rollNo': student.roll_no or '—',
            'email': student.email,
            'phone': student.phone or '—',
            'avatarColor': student.avatar_color,
        },
        'progress': {'period': 'This term', 'counts': counts},
        'status': {
            'state': 'on_track', 'message': '', 'sentBack': returns, 'blocked': counts[Status.BLOCKED], 'lateTasks': 0,
            'avgDaysPerTask': round(sum(done_days) / len(done_days), 1) if done_days else 0,
        },
        'tasks': [task_json(t, with_history=False) for t in their_tasks],
        'activity': [
            {'id': e.pk, 'text': f'{e.by.name if e.by else "Someone"}: {e.task_id} "{e.task.title}" {_event_words(e)}', 'when': e.at.strftime('%d %b, %H:%M')}
            for e in recent
        ],
        'dateRange': '',
    })


def _day(d):
    return f'{d.day} {d:%b}'  # "4 Dec" (strftime %-d does not work on Windows)


def _event_words(e):
    if e.type == TaskEvent.Type.STATUS:
        return f'moved to {Status(e.to_value).label}'
    return {'created': 'created', 'assigned': 'assigned', 'edited': 'edited'}.get(e.type, e.type)
