import AdminSidebar from "../../components/Admin/AdminSidebar";
import OrderManager from "../../components/Admin/OrderManager";
import ProtectedRoute from "../../components/ProtectedRoute";
import styles from "../AdminPage.module.css";

function OrdersAdminPage() {
  return (
    <ProtectedRoute adminOnly>
      <div className={styles.adminPage}>
        <AdminSidebar activeTab="orders" />
        <main className={styles.mainContent}>
          <div className={styles.header}>
            <h1>Заказы</h1>
            <p className={styles.subtitle}>Новые заказы появляются сами, со звуком. Двигайте заказ по шагам одной кнопкой</p>
          </div>
          <OrderManager />
        </main>
      </div>
    </ProtectedRoute>
  );
}

export default OrdersAdminPage;
