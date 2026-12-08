import { IdCard, Mail, Phone } from 'lucide-react';
import { Avatar, Button, Chip } from '../ui';
import styles from './MemberProfileHeader.module.css';

/** Top card on the member details page: avatar, name, role, team, contact and actions. */
export default function MemberProfileHeader({ member, onMessage, onAssignTask }) {
  const contacts = [
    { icon: IdCard, label: 'Roll no.', value: `Roll no. ${member.rollNo}` },
    { icon: Mail, label: 'Email', value: member.email, href: `mailto:${member.email}` },
    { icon: Phone, label: 'Phone', value: member.phone, href: `tel:${member.phone.replace(/\s/g, '')}` },
  ];

  return (
    <section className={styles.card} aria-label="Member profile">
      <div className={styles.identity}>
        <Avatar name={member.name} size={132} color={member.avatarColor} ring />
        <div className={styles.text}>
          <h2 className={styles.name}>{member.name}</h2>
          <p className={styles.role}>{member.role}</p>
          <div className={styles.chips}>
            <Chip tone="accent">{member.team}</Chip>
            <Chip>Mentor: {member.mentor}</Chip>
          </div>
        </div>
      </div>

      <ul className={styles.contacts}>
        {contacts.map(({ icon: Icon, label, value, href }) => (
          <li key={label}>
            <Icon size={18} strokeWidth={1.8} aria-label={label} />
            {href ? <a href={href}>{value}</a> : <span>{value}</span>}
          </li>
        ))}
      </ul>

      <div className={styles.actions}>
        {onMessage && (
          <Button variant="outline" onClick={onMessage}>
            Message
          </Button>
        )}
        {onAssignTask && (
          <Button variant="primary" onClick={onAssignTask}>
            Assign task
          </Button>
        )}
      </div>
    </section>
  );
}
