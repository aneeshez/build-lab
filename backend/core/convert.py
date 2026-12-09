"""
Turn models into the JSON the React app uses. Keys are camelCase to match the frontend,
so the frontend needs no field mapping.
"""
from collections import Counter

from django.db.models import Count

from .models import Status, Task, TaskEvent, User


def user_json(u):
    return {
        'id': u.username,
        'name': u.name,
        'email': u.email,
        'role': u.role,
        'title': u.title,
        'teamId': u.team_id,
        'avatarColor': u.avatar_color,
    }


def event_json(e):
    return {
        'at': e.at.isoformat(),
        'by': e.by.name if e.by else 'Someone',
        'type': e.type,
        'from': e.from_value or None,
        'to': e.to_value or None,
        'note': e.note or None,
    }


def task_json(t, with_history=True):
    data = {
        'id': t.id,
        'projectId': t.project_id,
        'sprintId': t.sprint_id,
        'title': t.title,
        'description': t.description,
        'status': t.status,
        'priority': t.priority,
        'assigneeId': t.assignee.username if t.assignee else None,
        'dueDate': t.due_date.isoformat() if t.due_date else None,
        'tag': t.tag,
        'blockedReason': t.blocked_reason,
        'submittedAt': t.submitted_at.isoformat() if t.submitted_at else None,
        'createdBy': t.created_by.name if t.created_by else '',
        'createdAt': t.created_at.isoformat(),
        'updatedAt': t.updated_at.isoformat(),
    }
    if with_history:
        data['history'] = [event_json(e) for e in t.events.all()]
    return data


def sprint_json(s):
    # Team-wide counts, so students see the sprint's real progress (they only see their own tasks).
    per_status = dict(s.tasks.values_list('status').annotate(n=Count('id')))
    return {
        'id': s.id,
        'projectId': s.project_id,
        'name': s.name,
        'goal': s.goal,
        'startDate': s.start_date.isoformat(),
        'endDate': s.end_date.isoformat(),
        'status': s.status,
        'counts': {st: per_status.get(st, 0) for st in Status.values},
    }


def projects_json(projects):
    """Projects with their task counts per status, students and how often work was sent back."""
    projects = list(projects)
    ids = [p.pk for p in projects]
    counts = {}
    rows = Task.objects.filter(project_id__in=ids).values('project_id', 'status').annotate(n=Count('id'))
    for row in rows:
        counts.setdefault(row['project_id'], {})[row['status']] = row['n']
    sent_back = Counter(
        TaskEvent.objects.filter(task__project_id__in=ids, type=TaskEvent.Type.STATUS, from_value=Status.IN_REVIEW, to_value=Status.IN_PROGRESS)
        .values_list('task__project_id', flat=True)
    )
    members = dict(User.objects.filter(team__project__in=ids).values_list('team_id').annotate(n=Count('id')))
    return [
        {
            'id': p.pk,
            'name': p.name,
            'teamName': p.team.name,
            'mentorId': p.team.mentor.username if p.team.mentor else None,
            'members': members.get(p.pk, 0),
            'sentBack': sent_back.get(p.pk, 0),
            'color': p.color,
            'description': p.description,
            'counts': {s: counts.get(p.pk, {}).get(s, 0) for s in Status.values},
        }
        for p in projects
    ]



def submission_json(s):
    """One submission for review, with the mentor's decision if there is one."""
    review = getattr(s, 'review', None)
    return {
        'id': s.pk,
        'attempt': s.attempt,
        'studentId': s.student.username if s.student else None,
        'note': s.note,
        'link': s.link,
        'submittedAt': s.submitted_at.isoformat(),
        'review': {
            'decision': review.decision,
            'feedback': review.feedback,
            'reviewerName': review.reviewer.name if review.reviewer else 'Someone',
            'reviewedAt': review.reviewed_at.isoformat(),
        } if review else None,
    }
