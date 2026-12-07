import AdminSidebar from "../../components/Admin/AdminSidebar";
import TableManager from "../../components/Admin/TableManager";
import ProtectedRoute from "../../components/ProtectedRoute";
import styles from "../AdminPage.module.css";

function TablesAdminPage() {
  return (
    <ProtectedRoute adminOnly>
      <div className={styles.adminPage}>
        <AdminSidebar activeTab="tables" />
        <main className={styles.mainContent}>
          <div className={styles.header}>
            <h1>Столики</h1>
            <p className={styles.subtitle}>У каждого столика свой QR-код: гости сканируют его и заказывают прямо со стола</p>
          </div>
          <TableManager />
        </main>
      </div>
    </ProtectedRoute>
  );
}

export default TablesAdminPage;
