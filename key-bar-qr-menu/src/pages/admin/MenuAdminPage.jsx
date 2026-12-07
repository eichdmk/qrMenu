import AdminSidebar from "../../components/Admin/AdminSidebar";
import MenuManager from "../../components/Admin/MenuManager";
import ProtectedRoute from "../../components/ProtectedRoute";
import styles from "../AdminPage.module.css";

function MenuAdminPage() {
  return (
    <ProtectedRoute adminOnly>
      <div className={styles.adminPage}>
        <AdminSidebar activeTab="menu" />
        <main className={styles.mainContent}>
          <div className={styles.header}>
            <h1>Блюда</h1>
            <p className={styles.subtitle}>Добавляйте блюда, меняйте фото и цены, скрывайте то, чего нет в наличии</p>
          </div>
          <MenuManager />
        </main>
      </div>
    </ProtectedRoute>
  );
}

export default MenuAdminPage;
