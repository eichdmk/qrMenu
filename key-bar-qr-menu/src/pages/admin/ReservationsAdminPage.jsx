import AdminSidebar from "../../components/Admin/AdminSidebar";
import ReservationManager from "../../components/Admin/ReservationManager";
import ProtectedRoute from "../../components/ProtectedRoute";
import styles from "../AdminPage.module.css";

function ReservationsAdminPage() {
  return (
    <ProtectedRoute adminOnly>
      <div className={styles.adminPage}>
        <AdminSidebar activeTab="reservations" />
        <main className={styles.mainContent}>
          <div className={styles.header}>
            <h1>Бронирования</h1>
            <p className={styles.subtitle}>Подтверждайте заявки с сайта и следите за предстоящими визитами</p>
          </div>
          <ReservationManager />
        </main>
      </div>
    </ProtectedRoute>
  );
}

export default ReservationsAdminPage;
