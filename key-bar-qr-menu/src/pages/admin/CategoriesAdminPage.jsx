import AdminSidebar from "../../components/Admin/AdminSidebar";
import CategoryManager from "../../components/Admin/CategoryManager";
import ProtectedRoute from "../../components/ProtectedRoute";
import styles from "../AdminPage.module.css";

function CategoriesAdminPage() {
  return (
    <ProtectedRoute adminOnly>
      <div className={styles.adminPage}>
        <AdminSidebar activeTab="categories" />
        <main className={styles.mainContent}>
          <div className={styles.header}>
            <h1>Категории</h1>
            <p className={styles.subtitle}>Разделы меню, по которым гости листают блюда</p>
          </div>
          <CategoryManager />
        </main>
      </div>
    </ProtectedRoute>
  );
}

export default CategoriesAdminPage;
