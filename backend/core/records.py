"""
Write the assignment, submission and review records (Day 6 models).
Used by the dedicated endpoints (/assign/, /submit/, /review/) and by PATCH /api/tasks/{id}/,
so both ways of changing a task leave the same records behind.
"""
from django.utils import timezone

from .models import Review, TaskAssignment, TaskSubmission


def record_assignment(task, student, by, note=''):
    return TaskAssignment.objects.create(task=task, student=student, assigned_by=by, note=note[:300])


def record_submission(task, student, note='', link=''):
    attempt = task.submissions.count() + 1
    return TaskSubmission.objects.create(task=task, student=student, attempt=attempt, note=note, link=link)


def open_submission(task):
    """The latest submission still waiting for a review (made on the spot for older tasks that have none)."""
    latest = task.submissions.filter(review__isnull=True).order_by('-attempt').first()
    if latest:
        return latest
    return record_submission(task, task.assignee)


def record_review(task, reviewer, decision, feedback=''):
    return Review.objects.create(submission=open_submission(task), reviewer=reviewer, decision=decision,
                                 feedback=feedback, reviewed_at=timezone.now())
