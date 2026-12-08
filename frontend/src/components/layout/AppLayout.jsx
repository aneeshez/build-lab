import { Outlet } from 'react-router-dom';
import Sidebar from './Sidebar';
import styles from './AppLayout.module.css';

/** Page shell: the plum frame with the sidebar on the left and the routed page on the right. */
export default function AppLayout() {
  return (
    <div className={styles.page}>
      <div className={styles.frame}>
        <Sidebar />
        <main className={styles.content}>
          <Outlet />
        </main>
      </div>
    </div>
  );
}
