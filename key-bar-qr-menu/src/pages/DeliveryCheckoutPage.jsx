import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { createOrder } from "../api/orders";
import { useCart } from "../contexts/CartContext";
import { formatPrice } from "../utils/format";
import { getImageUrl } from "../api/constants";
import { toast } from "react-toastify";
import { useScrollToTop } from "../hooks/useScrollToTop";
import { CashIcon, CardIcon, UserIcon, PhoneIcon, ShoppingCartIcon } from "../components/Icons";
import { formatPhone, isValidPhone } from "../utils/phone";
import styles from "./TakeawayCheckoutPage.module.css";

function DeliveryCheckoutPage() {
  const { items, clearCart, total } = useCart();
  const navigate = useNavigate();

  const [customerInfo, setCustomerInfo] = useState({ name: "", phone: "" });
  const [address, setAddress] = useState({
    street: "",
    house: "",
    entrance: "",
    floor: ""
  });
  const [comment, setComment] = useState("");
  const [orderPlaced, setOrderPlaced] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [orderId, setOrderId] = useState(null);
  const [paymentMethod, setPaymentMethod] = useState("cash");
  const [errors, setErrors] = useState({});
  const [addressLine, setAddressLine] = useState("");
  const [addressLineSuggestions, setAddressLineSuggestions] = useState([]);
  const [isAddressLoading, setIsAddressLoading] = useState(false);
  const [showAddressDropdown, setShowAddressDropdown] = useState(false);
  const addressInputRef = useRef(null);
  const [streetSuggestions, setStreetSuggestions] = useState([]);
  const [isStreetLoading, setIsStreetLoading] = useState(false);
  const [showStreetDropdown, setShowStreetDropdown] = useState(false);
  const streetInputRef = useRef(null);
  const [houseSuggestions, setHouseSuggestions] = useState([]);
  const [isHouseLoading, setIsHouseLoading] = useState(false);
  const [showHouseDropdown, setShowHouseDropdown] = useState(false);
  const houseInputRef = useRef(null);

  const DADATA_API_KEY = import.meta.env.VITE_DADATA_API_KEY;

  const DELIVERY_FEE = 200; 

  useScrollToTop();

  const handleCustomerInfoChange = (e) => {
    const { name } = e.target;
    const value = name === "phone" ? formatPhone(e.target.value) : e.target.value;
    setCustomerInfo((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) setErrors((prev) => ({ ...prev, [name]: undefined }));
  };

  const handleAddressChange = (e) => {
    const { name, value } = e.target;
    setAddress((prev) => ({ ...prev, [name]: value }));
    if (name === 'street') {
      setShowStreetDropdown(true);
    }
    if (name === 'house') {
      setShowHouseDropdown(true);
    }
  };

  const handleAddressLineChange = (e) => {
    const value = e.target.value;
    setAddressLine(value);
    setShowAddressDropdown(true);
    if (errors.addressLine) setErrors((prev) => ({ ...prev, addressLine: undefined }));
  };

  const handleCommentChange = (e) => {
    setComment(e.target.value);
  };

  useEffect(() => {
    if (!DADATA_API_KEY) return;
    const query = (address.street || '').trim();
    if (query.length < 3) {
      setStreetSuggestions([]);
      return;
    }
    setIsStreetLoading(true);
    const controller = new AbortController();
    const timeoutId = setTimeout(async () => {
      try {
        const res = await fetch('https://suggestions.dadata.ru/suggestions/api/4_1/rs/suggest/address', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Accept': 'application/json',
            'Authorization': `Token ${DADATA_API_KEY}`
          },
          signal: controller.signal,
          body: JSON.stringify({
            query,
            count: 10,
            from_bound: { value: 'street' },
            to_bound: { value: 'street' },
            locations: [{ kladr_id: '2000000000000' }],
            locations_boost: [{ city: 'Грозный' }]
          })
        });
        const data = await res.json();
        const items = (data?.suggestions || []).map(s => ({
          street: s.data?.street_with_type || s.value,
          city: s.data?.city_with_type || s.data?.settlement_with_type || ''
        }));
        setStreetSuggestions(items.slice(0, 8));
      } catch (_) {
      } finally {
        setIsStreetLoading(false);
      }
    }, 300);
    return () => {
      controller.abort();
      clearTimeout(timeoutId);
    };
  }, [address.street, DADATA_API_KEY]);

  const handleSelectStreet = (item) => {
    setAddress(prev => ({ ...prev, street: item.street }));
    setStreetSuggestions([]);
    setShowStreetDropdown(false);
    setTimeout(() => {
      houseInputRef.current?.querySelector('input[name="house"]').focus();
    }, 0);
  };

  // Обработка кликов вне выпадающих списков
  useEffect(() => {
    const onClickOutside = (e) => {
      if (addressInputRef.current && !addressInputRef.current.contains(e.target)) {
        setShowAddressDropdown(false);
      }
      if (streetInputRef.current && !streetInputRef.current.contains(e.target)) {
        setShowStreetDropdown(false);
      }
      if (houseInputRef.current && !houseInputRef.current.contains(e.target)) {
        setShowHouseDropdown(false);
      }
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, []);

  useEffect(() => {
    if (!DADATA_API_KEY) return;
    const query = (addressLine || '').trim();
    if (query.length < 3) {
      setAddressLineSuggestions([]);
      setIsAddressLoading(false);
      return;
    }
    setIsAddressLoading(true);
    const controller = new AbortController();
    const timeoutId = setTimeout(async () => {
      try {
        const res = await fetch('https://suggestions.dadata.ru/suggestions/api/4_1/rs/suggest/address', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Accept': 'application/json',
            'Authorization': `Token ${DADATA_API_KEY}`
          },
          signal: controller.signal,
          body: JSON.stringify({
            query,
            count: 10,
            // Убираем ограничения по границам для поиска полного адреса
            locations: [{ kladr_id: '2000000000000' }],
            locations_boost: [{ city: 'Грозный' }]
          })
        });
        const data = await res.json();
        const items = (data?.suggestions || []).map(s => ({
          value: s.value,
          street: s.data?.street_with_type || s.data?.street || '',
          house: s.data?.house || ''
        }));
        setAddressLineSuggestions(items);
      } catch (err) {
        if (err.name !== 'AbortError') {
          console.error('Ошибка при загрузке адресов:', err);
        }
      } finally {
        setIsAddressLoading(false);
      }
    }, 300);
    return () => {
      controller.abort();
      clearTimeout(timeoutId);
    };
  }, [addressLine, DADATA_API_KEY]);

  const handleSelectAddressLine = (item) => {
    setAddressLine(item.value);
    setAddress(prev => ({ ...prev, street: item.street, house: item.house }));
    setAddressLineSuggestions([]);
    setShowAddressDropdown(false);
    setTimeout(() => {
      const next = document.querySelector('input[name="entrance"]');
      next?.focus();
    }, 0);
  };

  useEffect(() => {
    if (!DADATA_API_KEY) return;
    const street = (address.street || '').trim();
    const houseQuery = (address.house || '').trim();
    if (!street || houseQuery.length < 1) {
      setHouseSuggestions([]);
      return;
    }
    setIsHouseLoading(true);
    const controller = new AbortController();
    const timeoutId = setTimeout(async () => {
      try {
        const res = await fetch('https://suggestions.dadata.ru/suggestions/api/4_1/rs/suggest/address', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Accept': 'application/json',
            'Authorization': `Token ${DADATA_API_KEY}`
          },
          signal: controller.signal,
          body: JSON.stringify({
            query: `${street} ${houseQuery}`,
            count: 10,
            from_bound: { value: 'house' },
            to_bound: { value: 'house' },
            locations: [{ kladr_id: '2000000000000' }],
            locations_boost: [{ city: 'Грозный' }]
          })
        });
        const data = await res.json();
        const items = (data?.suggestions || []).map(s => ({
          house: s.data?.house || s.value,
          full: s.value
        }));
        setHouseSuggestions(items.slice(0, 10));
      } catch (_) {
      } finally {
        setIsHouseLoading(false);
      }
    }, 250);
    return () => {
      controller.abort();
      clearTimeout(timeoutId);
    };
  }, [address.street, address.house, DADATA_API_KEY]);

  const handleSelectHouse = (item) => {
    setAddress(prev => ({ ...prev, house: item.house }));
    setHouseSuggestions([]);
    setShowHouseDropdown(false);
    setTimeout(() => {
      const next = document.querySelector('input[name="entrance"]');
      next?.focus();
    }, 0);
  };

  const validate = () => {
    if (items.length === 0) {
      toast.error("Корзина пуста");
      return false;
    }
    const next = {};
    if (!customerInfo.name.trim()) next.name = "Как к вам обращаться?";
    if (!customerInfo.phone) next.phone = "Укажите телефон для курьера";
    else if (!isValidPhone(customerInfo.phone)) next.phone = "Проверьте номер: нужно 11 цифр";
    if (!(address.street && address.house) && !addressLine.trim()) next.addressLine = "Укажите улицу и дом";
    setErrors(next);
    const firstKey = Object.keys(next)[0];
    if (firstKey) {
      const el = document.querySelector(`[name="${firstKey}"]`);
      el?.scrollIntoView({ behavior: "smooth", block: "center" });
      el?.focus({ preventScroll: true });
      return false;
    }
    return true;
  };

  const buildAddressString = () => {
    const parts = [];
    if (address.street && address.house) {
      parts.push(`${address.street}, д. ${address.house}`);
    } else if (addressLine) {
      parts.push(addressLine);
    }
    if (address.entrance) parts.push(`подъезд ${address.entrance}`);
    if (address.floor) parts.push(`этаж ${address.floor}`);
    return parts.join(", ");
  };

  const paymentReturnUrl = useMemo(
    () => `${window.location.origin}/payment/result`,
    []
  );

  const handleCheckout = async () => {
    if (!validate()) return;

    setIsSubmitting(true);
    try {
      const composedComment = [
        `Доставка: ${buildAddressString()}`,
        comment ? `Комментарий: ${comment}` : null
      ].filter(Boolean).join(" | ");

      const orderData = {
        orderType: "delivery",
        customerName: customerInfo.name,
        customerPhone: customerInfo.phone,
        comment: composedComment,
        deliveryAddress: buildAddressString(),
        deliveryFee: DELIVERY_FEE,
        paymentMethod,
        paymentReturnUrl,
        paymentMetadata: {
          channel: "delivery",
          customerPhone: customerInfo.phone,
        },
        items: items.map(item => ({
          id: item.id,
          quantity: item.quantity,
          price: item.price,
          item_comment: item.item_comment || null
        }))
      };

      const response = await createOrder(orderData);

      if (paymentMethod === "card") {
        const confirmationUrl = response?.payment?.confirmation_url;
        const paymentId = response?.payment?.id;

        if (paymentId) {
          sessionStorage.setItem("kb_recent_payment_id", paymentId);
        }

        if (confirmationUrl) {
                    window.location.href = confirmationUrl;
          return;
        }
        toast.error("Не удалось получить ссылку для оплаты. Попробуйте снова.");
        return;
      }

      setOrderId(response.order_id || response.id);
      setOrderPlaced(true);
      clearCart();
      sessionStorage.clear();
          } catch (error) {
      toast.error(error.response?.data?.message || "Не удалось оформить заказ. Попробуйте ещё раз");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (orderPlaced) {
    return (
      <div className={styles.successPage}>
        <div className={styles.successContent}>
          <div className={styles.successIcon}>✓</div>
          <div className={styles.headerSection}>
            <h1 className={styles.successTitle}>Заказ оформлен!</h1>
            {orderId && (
              <div className={styles.orderNumber}>
                <span className={styles.orderNumberLabel}>№</span>
                <span className={styles.orderNumberValue}>{orderId}</span>
              </div>
            )}
          </div>
          <p className={styles.successText}>
            Ваш заказ на доставку принят. Мы свяжемся с вами для уточнения деталей.
          </p>
          <div className={styles.orderInfo}>
            <div className={styles.infoCard}>
              <div className={styles.infoIcon}><UserIcon size={20} /></div>
              <div className={styles.infoContent}>
                <span className={styles.infoLabel}>Имя</span>
                <span className={styles.infoValue}>{customerInfo.name}</span>
              </div>
            </div>
            <div className={styles.infoCard}>
              <div className={styles.infoIcon}><PhoneIcon size={20} /></div>
              <div className={styles.infoContent}>
                <span className={styles.infoLabel}>Телефон</span>
                <span className={styles.infoValue}>{customerInfo.phone}</span>
              </div>
            </div>
          </div>
          <button 
            className={styles.homeButton} 
            onClick={() => navigate("/")}
          >
                        Вернуться на главную
          </button>
        </div>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className={styles.emptyPage}>
        <div className={styles.emptyContent}>
          <div className={styles.emptyIcon}><ShoppingCartIcon size={30} /></div>
          <h2 className={styles.emptyTitle}>Корзина пуста</h2>
          <p className={styles.emptyText}>Добавьте блюда из меню</p>
          <button 
            className={styles.menuButton}
            onClick={() => navigate('/')}>
            Вернуться в меню
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.checkoutPage}>
      <div className={styles.container}>
        <header className={styles.header}>
          <div className={styles.headerContent}>
            <div className={styles.headerText}>
              <h1 className={styles.headerTitle}>Оформление доставки</h1>
              <p className={styles.headerSubtitle}>Заполните адрес и контакты</p>
            </div>
          </div>
        </header>

        <div className={styles.content}>
          <div className={styles.orderSummary}>
            <h3 className={styles.summaryTitle}>
              Ваш заказ
            </h3>
            <div className={styles.items}>
              {items.map((item) => (
                <div key={item.id} className={styles.item}>
                  <div className={styles.itemImage}>
                    <img 
                      src={getImageUrl(item.image_url)} 
                      alt={item.name}
                      onError={(e) => { e.target.src = "/placeholder-dish.svg"; }}
                    />
                  </div>
                  <div className={styles.itemInfo}>
                    <span className={styles.itemName}>{item.name}</span>
                    <span className={styles.itemPrice}>
                      {formatPrice(item.price)} × {item.quantity}
                    </span>
                  </div>
                  <span className={styles.itemTotal}>
                    {formatPrice(item.price * item.quantity)}
                  </span>
                </div>
              ))}
            </div>
            <div className={styles.total}>
              <span className={styles.totalLabel}>Товары:</span>
              <span className={styles.totalValue}>{formatPrice(total)}</span>
            </div>
            <div className={styles.total}>
              <span className={styles.totalLabel}>Доставка:</span>
              <span className={styles.totalValue}>{formatPrice(DELIVERY_FEE)}</span>
            </div>
            <div className={styles.total}>
              <span className={styles.totalLabel}>Итого к оплате:</span>
              <span className={styles.totalValue}>{formatPrice(total + DELIVERY_FEE)}</span>
            </div>
          </div>

          <div className={styles.customerForm}>
            <h3 className={styles.formTitle}>
              Контакты и адрес
            </h3>

            <div className={styles.formGroup}>
              <label className={styles.formLabel}><span className={styles.labelIcon}></span>Имя *</label>
              <input type="text" name="name" value={customerInfo.name} onChange={handleCustomerInfoChange} placeholder="Введите ваше имя" className={`${styles.formInput} ${errors.name ? styles.formInputError : ""}`} autoComplete="name" aria-invalid={!!errors.name} />
              {errors.name && <p className={styles.fieldError} role="alert">{errors.name}</p>}
            </div>

            <div className={styles.formGroup}>
              <label className={styles.formLabel}><span className={styles.labelIcon}></span>Телефон *</label>
              <input type="tel" name="phone" value={customerInfo.phone} onChange={handleCustomerInfoChange} placeholder="+7 (999) 123-45-67" className={`${styles.formInput} ${errors.phone ? styles.formInputError : ""}`} inputMode="tel" autoComplete="tel" aria-invalid={!!errors.phone} />
              {errors.phone && <p className={styles.fieldError} role="alert">{errors.phone}</p>}
            </div>

            <div className={styles.formGroup} ref={addressInputRef} style={{ position: 'relative' }}>
              <label className={styles.formLabel}><span className={styles.labelIcon}></span>Адрес (улица и дом) *</label>
              <input 
                type="text" 
                name="addressLine" 
                value={addressLine} 
                onChange={handleAddressLineChange} 
                placeholder="Например: проспект Путина 1" 
                className={`${styles.formInput} ${errors.addressLine ? styles.formInputError : ""}`} 
                aria-invalid={!!errors.addressLine}
                autoComplete="off" 
                onFocus={() => {
                  if (addressLine && addressLine.length >= 3) {
                    setShowAddressDropdown(true);
                  }
                }}
              />
              {DADATA_API_KEY && showAddressDropdown && (addressLineSuggestions.length > 0 || isAddressLoading) && (
                <div style={{ 
                  position: 'absolute', 
                  top: '100%', 
                  left: 0, 
                  right: 0, 
                  background: '#fff', 
                  border: '1px solid #eee', 
                  borderRadius: 8, 
                  boxShadow: '0 8px 24px rgba(0,0,0,0.08)', 
                  zIndex: 10, 
                  marginTop: 6, 
                  maxHeight: 240, 
                  overflowY: 'auto'
                }}>
                  {isAddressLoading && (
                    <div style={{ padding: '10px 12px', color: '#666', textAlign: 'center' }}>Загрузка адресов...</div>
                  )}
                  {!isAddressLoading && addressLineSuggestions.length === 0 && addressLine.length >= 3 && (
                    <div style={{ padding: '10px 12px', color: '#666', textAlign: 'center' }}>Адреса не найдены</div>
                  )}
                  {addressLineSuggestions.map((s, idx) => (
                    <button 
                      key={idx} 
                      type="button" 
                      onClick={() => handleSelectAddressLine(s)} 
                      onMouseDown={(e) => e.preventDefault()}
                      style={{ 
                        width: '100%', 
                        textAlign: 'left', 
                        padding: '10px 12px', 
                        border: 'none', 
                        background: 'transparent', 
                        cursor: 'pointer',
                        transition: 'background-color 0.2s'
                      }}
                      onMouseEnter={(e) => e.target.style.backgroundColor = '#f5f5f5'}
                      onMouseLeave={(e) => e.target.style.backgroundColor = 'transparent'}
                    >
                      <div style={{ fontWeight: 600, color: "black", fontSize: '14px' }}>{s.value}</div>
                    </button>
                  ))}
                </div>
              )}
              {errors.addressLine && <p className={styles.fieldError} role="alert">{errors.addressLine}</p>}
            </div>

            <div className={styles.formGroup}>
              <label className={styles.formLabel}>Подъезд</label>
              <input placeholder="Необязательно" type="text" name="entrance" value={address.entrance} onChange={handleAddressChange} className={styles.formInput} />
            </div>

            <div className={styles.formGroup}>
              <label className={styles.formLabel}>Этаж</label>
              <input placeholder="Необязательно" type="text" name="floor" value={address.floor} onChange={handleAddressChange} className={styles.formInput} />
            </div>

            <div className={styles.formGroup}>
              <label className={styles.formLabel}><span className={styles.labelIcon}></span>Комментарий к заказу</label>
              <textarea name="comment" value={comment} onChange={handleCommentChange} placeholder="Например: Позвоните за 5 минут до приезда..." className={styles.formTextarea} rows={3} maxLength={500} />
              <div className={styles.charCount}>{comment.length}/500</div>
            </div>

            <p className={styles.consentNote}>
              Нажимая «Оформить доставку», вы подтверждаете, что ознакомлены и
              соглашаетесь с <a href="/privacy">Политикой конфиденциальности</a>,
              <a href="/terms"> Условиями использования</a> и
              <a href="/offer"> Публичной офертой</a> Key Bar.
            </p>

            <div className={styles.formGroup}>
              <label className={styles.formLabel}>Способ оплаты *</label>
              <div className={styles.paymentOptions}>
                <button
                  type="button"
                  className={`${styles.paymentOption} ${paymentMethod === "cash" ? styles.paymentOptionActive : ""}`}
                  onClick={() => setPaymentMethod("cash")}
                  disabled={isSubmitting}
                >
                  <span className={styles.paymentOptionIcon}>
                    <CashIcon size={30} />
                  </span>
                  <span className={styles.paymentOptionText}>
                    <span className={styles.paymentOptionTitle}>Наличными</span>
                    <span className={styles.paymentOptionHint}>Оплата при получении</span>
                  </span>
                </button>
                <button
                  type="button"
                  className={`${styles.paymentOption} ${paymentMethod === "card" ? styles.paymentOptionActive : ""}`}
                  onClick={() => setPaymentMethod("card")}
                  disabled={isSubmitting}
                >
                  <span className={styles.paymentOptionIcon}>
                    <CardIcon size={30} />
                  </span>
                  <span className={styles.paymentOptionText}>
                    <span className={styles.paymentOptionTitle}>Картой онлайн</span>
                    <span className={styles.paymentOptionHint}>Оплата через YooKassa</span>
                  </span>
                </button>
              </div>
            </div>

            <button className={styles.submitButton} onClick={handleCheckout} disabled={isSubmitting}>
              {isSubmitting ? (<><span className={styles.spinner}></span>Обработка...</>) : (<><span className={styles.buttonIcon}></span>Оформить доставку</>)}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default DeliveryCheckoutPage;


