"""
Who may see and change what. The React app follows the same rules
(frontend/src/config/permissions.js and workflow.js), but this file is the real gate.

    Admin    sees everything, assigns mentors, manages users. Does not change tasks.
    Mentor   works on the projects where they are the mentor: tasks, sprints, review.
    Student  sees their team's project and sprints, and only the tasks assigned to them.
             They move their own tasks: start, submit for review, block, unblock.
"""
from .models import Project, Role, Sprint, Status, Task

# (from, to) status moves a student may make on their own task.
STUDENT_MOVES = {
    (Status.TODO, Status.IN_PROGRESS),        # Start
    (Status.IN_PROGRESS, Status.IN_REVIEW),   # Submit (or resubmit) for review
    (Status.TODO, Status.BLOCKED),            # Block, with a reason
    (Status.IN_PROGRESS, Status.BLOCKED),
    (Status.BLOCKED, Status.IN_PROGRESS),     # Unblock
}


def is_admin(user):
    return user.role == Role.ADMIN


def is_mentor_of(user, project):
    return user.role == Role.MENTOR and project.mentor_id == user.pk


def visible_projects(user):
    if user.role == Role.ADMIN:
        return Project.objects.all()
    if user.role == Role.MENTOR:
        return Project.objects.filter(mentor=user)
    return Project.objects.filter(pk=user.team_id)


def visible_sprints(user):
    return Sprint.objects.filter(project__in=visible_projects(user))


def visible_tasks(user):
    if user.role == Role.ADMIN:
        return Task.objects.all()
    if user.role == Role.MENTOR:
        return Task.objects.filter(project__mentor=user)
    return Task.objects.filter(assignee=user)


def status_change_error(user, task, new_status):
    """None if the user may move the task to new_status, else a message saying why not."""
    old = task.status
    if new_status == old:
        return None
    if new_status not in Status.values:
        return f'"{new_status}" is not a task status.'
    if is_mentor_of(user, task.project):
        return None  # mentors may set any status (returning work also needs feedback: checked in views)
    if user.role == Role.STUDENT and task.assignee_id == user.pk:
        if (old, new_status) not in STUDENT_MOVES:
            return f"Students can't move a task from {Status(old).label} to {Status(new_status).label}. Your mentor approves work in review."
        return None
    return "You can't change this task."
