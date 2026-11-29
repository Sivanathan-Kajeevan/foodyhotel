import React, { useState, useEffect, useMemo } from 'react';
import {
  Sparkles,
  Flame,
  UtensilsCrossed,
  MessageSquare,
  Phone,
  Clock,
  MapPin,
  ArrowRight,
  CheckCircle,
  X,
  QrCode,
} from 'lucide-react';
import { CartProvider, useCart } from './context/CartContext';
import { Header } from './components/Header';
import { HeroBanner } from './components/HeroBanner';
import { FoodCard } from './components/FoodCard';
import { CartDrawer } from './components/CartDrawer';
import { CheckoutModal } from './components/CheckoutModal';
import { OrderTrackingModal } from './components/OrderTrackingModal';
import { AdminDashboard } from './components/AdminDashboard';
import { AdminLoginModal } from './components/AdminLoginModal';
import { ImageLightboxModal } from './components/ImageLightboxModal';
import { ChefLogin } from './components/ChefLogin';
import { ChefDashboard } from './components/ChefDashboard';
import { WaiterLogin } from './components/WaiterLogin';
import { WaiterDashboard } from './components/WaiterDashboard';
import { FoodDetailsModal } from './components/FoodDetailsModal';
import { TableReservationModal } from './components/TableReservationModal';
import { CustomerPortalModal } from './components/CustomerPortalModal';
import { TableSelectorModal } from './components/TableSelectorModal';
import { QrScannerModal } from './components/QrScannerModal';
import { Category, FoodItem, RestaurantTable, RestaurantSettings, Order, ChefUser, WaiterUser } from './types/foody';
import {
  fetchSettings,
  fetchCategories,
  fetchFoodItems,
  fetchTables,
  verifyTable,
  VerifyTableResponse,
  verifyAdminAuth,
  setAuthToken,
  verifyChefAuth,
  chefLogout,
  verifyWaiterAuth,
  waiterLogout,
  fetchOrderTrack,
} from './api/client';
import { realtimeManager } from './services/realtime';
import { INITIAL_CATEGORIES, INITIAL_FOOD_ITEMS, INITIAL_TABLES, INITIAL_SETTINGS } from './data/initialData';

function RestaurantContent() {
  const {
    tableNumber,
    isTableLocked,
    setTable,
    consumeTableSession,
    cartCount,
    cartTotal,
    cartBumpTick,
    setIsCartOpen,
    setIsCheckoutOpen,
    isFoodDetailsOpen,
    closeFoodDetails,
    activeCustomizingFood,
    activeEditingCartItem,
    addCustomizedToCart,
  } = useCart();

  const [isMobileCartBumping, setIsMobileCartBumping] = useState(false);
  useEffect(() => {
    if (cartBumpTick === 0) return;
    setIsMobileCartBumping(false);
    const raf = requestAnimationFrame(() => {
      setIsMobileCartBumping(true);
    });
    const timer = setTimeout(() => setIsMobileCartBumping(false), 550);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(timer);
    };
  }, [cartBumpTick]);

  // State
  const [settings, setSettings] = useState<RestaurantSettings>(INITIAL_SETTINGS);
  const [categories, setCategories] = useState<Category[]>(INITIAL_CATEGORIES);
  const [foodItems, setFoodItems] = useState<FoodItem[]>(INITIAL_FOOD_ITEMS);
  const [tables, setTables] = useState<RestaurantTable[]>(INITIAL_TABLES);
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);

  // Modals
  const [isAdminLoginOpen, setIsAdminLoginOpen] = useState(false);
  const [isAdminDashboardOpen, setIsAdminDashboardOpen] = useState(false);
  const [isAdminLoggedIn, setIsAdminLoggedIn] = useState(false);

  // Enlarged Food Image Lightbox State
  const [selectedLightboxFood, setSelectedLightboxFood] = useState<FoodItem | null>(null);
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);

  const handleOpenLightbox = (food: FoodItem) => {
    setSelectedLightboxFood(food);
    setIsLightboxOpen(true);
  };

  // Order Success & Tracking State
  const [successOrder, setSuccessOrder] = useState<Order | null>(null);
  const [successWhatsappUrl, setSuccessWhatsappUrl] = useState('');
  const [successWhatsappMsg, setSuccessWhatsappMsg] = useState('');
  const [trackingTokenOrId, setTrackingTokenOrId] = useState<string | null>(null);
  const [isOrderTrackingOpen, setIsOrderTrackingOpen] = useState(false);

  const activeOrderTrackRef = React.useRef<string | null>(null);
  useEffect(() => {
    activeOrderTrackRef.current =
      successOrder?.trackingToken || successOrder?.id || trackingTokenOrId || null;
  }, [successOrder?.trackingToken, successOrder?.id, trackingTokenOrId]);

  // Table Reservation, Customer Portal & QR Link Notice
  const [isReservationModalOpen, setIsReservationModalOpen] = useState(false);
  const [isCustomerPortalOpen, setIsCustomerPortalOpen] = useState(false);
  const [isTableSelectorOpen, setIsTableSelectorOpen] = useState(false);
  const [isQrScannerOpen, setIsQrScannerOpen] = useState(false);
  const [qrLinkNotice, setQrLinkNotice] = useState<string | null>(null);
  const [myOrderPhone, setMyOrderPhone] = useState<string>(() => {
    try {
      return sessionStorage.getItem('foody_my_order_phone') || '';
    } catch {
      return '';
    }
  });

  const tableLockRef = React.useRef({ isTableLocked, tableNumber });
  useEffect(() => {
    tableLockRef.current = { isTableLocked, tableNumber };
  }, [isTableLocked, tableNumber]);

  const adminOpenRef = React.useRef(isAdminDashboardOpen);
  useEffect(() => {
    adminOpenRef.current = isAdminDashboardOpen;
  }, [isAdminDashboardOpen]);

  const isResettingPaidRef = React.useRef(false);
  const handlePaidDineInReset = React.useCallback(
    (paidOrder?: Order) => {
      if (isResettingPaidRef.current) return;
      if (adminOpenRef.current) return;
      if (paidOrder && paidOrder.orderType !== 'Dine In') return;
      isResettingPaidRef.current = true;
      consumeTableSession();
      try {
        sessionStorage.removeItem('foody_active_track_token');
        sessionStorage.removeItem('foody_my_order_phone');
        sessionStorage.removeItem('foody_cart');
      } catch {}
      setSuccessOrder(null);
      setTrackingTokenOrId(null);
      setMyOrderPhone('');
      setIsOrderTrackingOpen(false);
      setIsCheckoutOpen(false);
      setIsCartOpen(false);
      window.history.replaceState(null, '', '/');
      setTimeout(() => {
        window.location.replace('/');
      }, 350);
    },
    [consumeTableSession, setIsCheckoutOpen, setIsCartOpen]
  );

  const handleCustomerPhoneEntered = React.useCallback((phone: string) => {
    const cleaned = String(phone || '').trim();
    if (!cleaned) return;
    setMyOrderPhone(cleaned);
    try {
      sessionStorage.setItem('foody_my_order_phone', cleaned);
    } catch {}
  }, []);

  const handleQrScanVerified = React.useCallback(
    (verification: VerifyTableResponse) => {
      if (!verification.valid || !verification.sessionToken) return;
      setTable(
        verification.tableNumber,
        verification.token || '',
        true,
        verification.sessionToken
      );
      setQrLinkNotice(null);
      setIsQrScannerOpen(false);
      setIsTableSelectorOpen(false);
      window.history.replaceState(
        null,
        '',
        `/?table=${verification.tableNumber}&session=${encodeURIComponent(verification.sessionToken)}`
      );
    },
    [setTable]
  );

  // 1. Initial Load & URL Parameter Detection (QR Code scan handling & Live Tracking)
  useEffect(() => {
    async function initApp() {
      try {
        // Detect table from QR Code query string: ?table=05&token=... OR dynamic ?table=05&session=...
        const urlParams = new URLSearchParams(window.location.search);
        const urlTable = urlParams.get('table');
        const urlToken = urlParams.get('token');
        const urlSession = urlParams.get('session');
        const urlTrack = urlParams.get('track') || urlParams.get('order');

        if (urlTrack) {
          setTrackingTokenOrId(urlTrack);
          setIsOrderTrackingOpen(true);
          fetchOrderTrack(urlTrack)
            .then((tracked) => {
              if (tracked.orderType === 'Dine In' && tracked.paymentStatus === 'paid') {
                consumeTableSession();
                try {
                  sessionStorage.removeItem('foody_active_track_token');
                } catch {}
                setIsOrderTrackingOpen(false);
                window.history.replaceState(null, '', '/');
                return;
              }
              setSuccessOrder(tracked);
              if (tracked.customerPhone) {
                handleCustomerPhoneEntered(tracked.customerPhone);
              }
            })
            .catch(() => {});
        } else {
          try {
            const savedTrack = sessionStorage.getItem('foody_active_track_token');
            if (savedTrack) {
              fetchOrderTrack(savedTrack)
                .then((tracked) => {
                  if (tracked.orderType === 'Dine In' && tracked.paymentStatus === 'paid') {
                    consumeTableSession();
                    try {
                      sessionStorage.removeItem('foody_active_track_token');
                      sessionStorage.removeItem('foody_my_order_phone');
                    } catch {}
                    window.history.replaceState(null, '', '/');
                    return;
                  }
                  setSuccessOrder(tracked);
                  setTrackingTokenOrId(tracked.trackingToken || tracked.id);
                  if (tracked.customerPhone) {
                    handleCustomerPhoneEntered(tracked.customerPhone);
                  }
                })
                .catch(() => {
                  try {
                    sessionStorage.removeItem('foody_active_track_token');
                  } catch {}
                });
            }
          } catch {}
        }

        if (urlTable) {
          const verification = await verifyTable(
            urlTable,
            urlToken || undefined,
            urlSession || undefined
          ).catch(() => null);

          if (verification && verification.valid && verification.sessionToken) {
            setTable(
              verification.tableNumber,
              verification.token || '',
              true,
              verification.sessionToken
            );
            setQrLinkNotice(null);
            // Replace static QR URL in browser bar with the dynamic single-use link
            window.history.replaceState(
              null,
              '',
              `/?table=${verification.tableNumber}&session=${encodeURIComponent(verification.sessionToken)}`
            );
          } else {
            consumeTableSession();
            window.history.replaceState(null, '', urlTrack ? `/?track=${encodeURIComponent(urlTrack)}` : '/');
            setQrLinkNotice(
              verification?.message ||
                'This table ordering link has already been used or is invalid. Please scan the QR code on your table again to start a new order.'
            );
          }
        } else {
          // If returning with a previously locked table session, re-verify it is still unused
          try {
            const wasLocked = sessionStorage.getItem('foody_table_locked') === 'true';
            const savedNum = sessionStorage.getItem('foody_table_number');
            const savedSession = sessionStorage.getItem('foody_table_session');
            if (wasLocked && savedNum && savedNum !== 'Takeaway') {
              if (!savedSession) {
                consumeTableSession();
              } else {
                const check = await verifyTable(savedNum, undefined, savedSession).catch(() => null);
                if (!check || !check.valid) {
                  consumeTableSession();
                  if (check?.reason === 'session_used') {
                    setQrLinkNotice(
                      check.message ||
                        'Your previous table ordering link was already used. Scan the table QR code again for a new order.'
                    );
                  }
                }
              }
            }
          } catch {}
        }

        // Fetch data in parallel
        const [loadedSettings, loadedCats, loadedFood, loadedTables, authState] = await Promise.all([
          fetchSettings().catch(() => INITIAL_SETTINGS),
          fetchCategories().catch(() => INITIAL_CATEGORIES),
          fetchFoodItems().catch(() => INITIAL_FOOD_ITEMS),
          fetchTables().catch(() => INITIAL_TABLES),
          verifyAdminAuth().catch(() => ({ authenticated: false })),
        ]);

        if (loadedSettings) setSettings(loadedSettings);
        if (loadedCats?.length) setCategories(loadedCats);
        if (loadedFood?.length) setFoodItems(loadedFood);
        if (loadedTables?.length) setTables(loadedTables);
        setIsAdminLoggedIn(Boolean(authState?.authenticated));
      } catch (err) {
        console.error('Initialization error:', err);
      } finally {
        setLoading(false);
      }
    }

    initApp();

    const unsubscribe = realtimeManager.subscribe((event) => {
      if (event.type === 'menu_updated') {
        if (event.data?.foodItems) {
          setFoodItems(event.data.foodItems);
        } else {
          fetchFoodItems().then((items) => setFoodItems(items)).catch(() => {});
        }
      } else if (
        event.type === 'order_status_updated' ||
        event.type === 'order_confirmed_to_kitchen' ||
        event.type === 'order_declined_by_waiter' ||
        event.type === 'kitchen_order_accepted' ||
        event.type === 'kitchen_order_ready' ||
        event.type === 'order_served' ||
        event.type === 'payment_updated' ||
        event.type === 'feedback_submitted'
      ) {
        if (event.data?.order) {
          const updated: Order = event.data.order;
          const matchesActiveOrder = Boolean(
            activeOrderTrackRef.current &&
              (updated.trackingToken === activeOrderTrackRef.current ||
                updated.id === activeOrderTrackRef.current)
          );
          const cleanUpdatedTable = String(updated.tableNumber || '').replace(/[^0-9]/g, '').padStart(2, '0');
          const matchesLockedTable = Boolean(
            tableLockRef.current.isTableLocked &&
              tableLockRef.current.tableNumber &&
              cleanUpdatedTable === String(tableLockRef.current.tableNumber).replace(/[^0-9]/g, '').padStart(2, '0')
          );

          if (updated.orderType === 'Dine In' && updated.paymentStatus === 'paid' && (matchesActiveOrder || matchesLockedTable)) {
            handlePaidDineInReset(updated);
            return;
          }

          setSuccessOrder((prev) => (prev && prev.id === updated.id ? updated : prev));
        }
      } else if (event.type === 'orders_updated') {
        const trackKey = activeOrderTrackRef.current;
        if (trackKey) {
          fetchOrderTrack(trackKey)
            .then((latest) => {
              if (latest.orderType === 'Dine In' && latest.paymentStatus === 'paid') {
                handlePaidDineInReset(latest);
                return;
              }
              setSuccessOrder((prev) => (prev && prev.id === latest.id ? latest : prev));
            })
            .catch(() => {});
        }
      } else if (event.type === 'categories_updated') {
        if (event.data?.categories) {
          setCategories(event.data.categories);
        }
      } else if (event.type === 'tables_updated') {
        if (event.data?.tables) {
          setTables(event.data.tables);
        }
      } else if (event.type === 'settings_updated') {
        if (event.data?.settings) {
          setSettings(event.data.settings);
        }
      }
    });

    return () => {
      unsubscribe();
    };
  }, []);

  // Check if URL specifies secret admin route (/sivakajee, #/sivakajee, or ?sivakajee)
  useEffect(() => {
    const checkAdminRoute = () => {
      const path = window.location.pathname.toLowerCase();
      const hash = window.location.hash.toLowerCase();
      const search = window.location.search.toLowerCase();

      const isSivakajee = path.includes('sivakajee') || hash.includes('sivakajee') || search.includes('sivakajee');
      if (isSivakajee) {
        if (isAdminLoggedIn) {
          setIsAdminDashboardOpen(true);
        } else {
          setIsAdminLoginOpen(true);
        }
      }
    };

    checkAdminRoute();

    window.addEventListener('popstate', checkAdminRoute);
    window.addEventListener('hashchange', checkAdminRoute);
    return () => {
      window.removeEventListener('popstate', checkAdminRoute);
      window.removeEventListener('hashchange', checkAdminRoute);
    };
  }, [isAdminLoggedIn]);

  // Filtered Food Dishes
  const filteredFood = useMemo(() => {
    let result = [...foodItems];

    if (selectedCategory !== 'all') {
      result = result.filter((item) => item.categoryId === selectedCategory);
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      result = result.filter(
        (item) =>
          item.name.toLowerCase().includes(q) ||
          item.description.toLowerCase().includes(q) ||
          item.categoryName.toLowerCase().includes(q)
      );
    }

    return result;
  }, [foodItems, selectedCategory, searchQuery]);

  // Today's Specials subset
  const specials = useMemo(() => {
    return foodItems.filter((item) => item.isSpecial && item.isAvailable);
  }, [foodItems]);

  // Popular Dishes subset
  const populars = useMemo(() => {
    return foodItems.filter((item) => item.isPopular && item.isAvailable);
  }, [foodItems]);

  // Handle Admin Dashboard trigger
  const handleOpenAdmin = () => {
    if (isAdminLoggedIn) {
      setIsAdminDashboardOpen(true);
    } else {
      setIsAdminLoginOpen(true);
    }
  };

  const handleAdminLogout = () => {
    setAuthToken(null);
    setIsAdminLoggedIn(false);
    setIsAdminDashboardOpen(false);
    if (
      window.location.pathname.toLowerCase().includes('sivakajee') ||
      window.location.hash.toLowerCase().includes('sivakajee') ||
      window.location.search.toLowerCase().includes('sivakajee')
    ) {
      window.history.pushState(null, '', '/');
    }
  };

  const handleCloseAdminLogin = () => {
    setIsAdminLoginOpen(false);
    // If not logged in and was on secret admin URL, clear route back to clean base
    if (
      !isAdminLoggedIn &&
      (window.location.pathname.toLowerCase().includes('sivakajee') ||
        window.location.hash.toLowerCase().includes('sivakajee') ||
        window.location.search.toLowerCase().includes('sivakajee'))
    ) {
      window.history.pushState(null, '', '/');
    }
  };

  const handleAdminLoginSuccess = () => {
    setIsAdminLoggedIn(true);
    setIsAdminLoginOpen(false);
    setIsAdminDashboardOpen(true);
  };

  const handleOrderSuccess = (order: Order, tokenOrWhatsappUrl?: string, whatsappMessage?: string) => {
    setSuccessOrder(order);
    const token = order.trackingToken || tokenOrWhatsappUrl || order.id;
    setTrackingTokenOrId(token);
    setIsOrderTrackingOpen(true);
    setQrLinkNotice(null);
    if (order.customerPhone) {
      handleCustomerPhoneEntered(order.customerPhone);
    }
    try {
      sessionStorage.setItem('foody_active_track_token', token);
    } catch {}
    if (whatsappMessage) {
      setSuccessWhatsappUrl(tokenOrWhatsappUrl || '');
      setSuccessWhatsappMsg(whatsappMessage);
    }
  };

  const handleDismissLiveBanner = (e: React.MouseEvent) => {
    e.stopPropagation();
    setSuccessOrder(null);
    setTrackingTokenOrId(null);
    try {
      sessionStorage.removeItem('foody_active_track_token');
    } catch {}
  };

  // Dynamically update page title whenever restaurant settings change
  useEffect(() => {
    if (settings?.restaurantName) {
      document.title = `${settings.restaurantName} | ${settings.tagline || 'Restaurant & Ice Cream'}`;
    }
  }, [settings]);

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF8F5]">
      {/* Top Navigation */}
      <Header
        settings={settings}
        onNavigateHome={() => {
          setSelectedCategory('all');
          setSearchQuery('');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onOpenReservations={() => setIsReservationModalOpen(true)}
        onOpenCustomerPortal={() => setIsCustomerPortalOpen(true)}
        onOpenTableSelector={() => setIsTableSelectorOpen(true)}
      />

      {/* Main Hero & Search */}
      <HeroBanner
        settings={settings}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        categories={categories}
        selectedCategory={selectedCategory}
        onSelectCategory={setSelectedCategory}
        onOpenTableSelector={() => setIsTableSelectorOpen(true)}
        onOpenReservations={() => setIsReservationModalOpen(true)}
        onOpenCustomerPortal={() => setIsCustomerPortalOpen(true)}
      />

      {/* Main Content Body */}
      <main className="flex-1 max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-6 sm:py-8 w-full space-y-8 sm:space-y-12">

        {qrLinkNotice && (
          <div
            role="alert"
            className="p-3.5 sm:p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-900 flex items-start sm:items-center justify-between gap-3 shadow-xs animate-in fade-in"
          >
            <div className="space-y-0.5 text-xs sm:text-sm">
              <p className="font-bold text-rose-950">Scan Table QR Code Again</p>
              <p className="text-rose-800">{qrLinkNotice}</p>
            </div>
            <button
              type="button"
              onClick={() => setQrLinkNotice(null)}
              aria-label="Dismiss QR link notice"
              className="p-1.5 rounded-xl hover:bg-rose-100 text-rose-700 shrink-0 cursor-pointer transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}
        
        {/* Real-Time Active Order Live Tracker Banner */}
        {successOrder && (
          <aside
            aria-label="Active order status"
            onClick={() => {
              setTrackingTokenOrId(successOrder.trackingToken || successOrder.id);
              setIsOrderTrackingOpen(true);
            }}
            className={`p-3.5 sm:p-4 rounded-2xl shadow-md border flex items-center justify-between gap-3 cursor-pointer hover:shadow-lg transition-all animate-in fade-in ${
              successOrder.status === 'Cancelled'
                ? 'bg-gradient-to-r from-rose-600 via-rose-500 to-rose-600 text-white border-rose-400'
                : successOrder.status === 'Completed'
                ? 'bg-gradient-to-r from-emerald-600 via-emerald-500 to-emerald-600 text-white border-emerald-400'
                : 'bg-gradient-to-r from-amber-500 via-amber-400 to-amber-500 text-stone-950 border-amber-300'
            }`}
          >
            <div className="flex items-center gap-3 min-w-0">
              {successOrder.status === 'Completed' ? (
                <CheckCircle className="w-5 h-5 text-white shrink-0" />
              ) : successOrder.status === 'Cancelled' ? (
                <X className="w-5 h-5 text-white shrink-0" />
              ) : (
                <span className="w-3 h-3 rounded-full bg-emerald-600 animate-ping inline-block shrink-0" />
              )}
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-mono font-bold text-xs bg-stone-950 text-amber-300 px-1.5 py-0.5 rounded">
                    {successOrder.id}
                  </span>
                  <span
                    className={`text-xs font-bold ${
                      successOrder.status === 'Completed' || successOrder.status === 'Cancelled'
                        ? 'text-white/95'
                        : 'text-stone-900'
                    }`}
                  >
                    {successOrder.tableNumber}
                  </span>
                  <span className="text-[11px] font-black uppercase px-2 py-0.5 rounded-full bg-stone-900 text-amber-400">
                    {successOrder.status === 'Cancelled'
                      ? 'Order Declined'
                      : successOrder.status === 'Completed'
                      ? 'Enjoy Meals!'
                      : successOrder.status === 'Ready'
                      ? 'Food Ready'
                      : successOrder.status === 'Preparing'
                      ? 'Preparing'
                      : 'Accept Order'}
                  </span>
                </div>
                <p
                  className={`text-xs mt-0.5 font-medium ${
                    successOrder.status === 'Completed' || successOrder.status === 'Cancelled'
                      ? 'text-white/95'
                      : 'text-stone-800'
                  }`}
                >
                  {successOrder.status === 'Cancelled'
                    ? `Order declined${successOrder.cancellationReason ? `: "${successOrder.cancellationReason}"` : '.'}`
                    : successOrder.status === 'Completed'
                    ? 'Order served! Tap to give feedback (FB / IG / Google) & view receipt.'
                    : 'Kitchen updating live. Tap here to track real-time preparation.'}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setTrackingTokenOrId(successOrder.trackingToken || successOrder.id);
                  setIsOrderTrackingOpen(true);
                }}
                className="px-3 py-1.5 rounded-xl bg-stone-950 text-amber-400 text-xs font-bold hover:bg-stone-800 transition-colors cursor-pointer"
              >
                {successOrder.status === 'Completed'
                  ? 'Feedback & Bill'
                  : successOrder.status === 'Cancelled'
                  ? 'View Reason'
                  : 'Track Order'}
              </button>
              <button
                type="button"
                onClick={handleDismissLiveBanner}
                aria-label="Dismiss order tracker"
                className={`p-1.5 rounded-xl transition-colors cursor-pointer ${
                  successOrder.status === 'Cancelled'
                    ? 'hover:bg-rose-700 text-white'
                    : successOrder.status === 'Completed'
                    ? 'hover:bg-emerald-700 text-white'
                    : 'hover:bg-amber-600/30 text-stone-900'
                }`}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </aside>
        )}

        {/* TODAY'S SPECIALS SECTION */}
        {!searchQuery && selectedCategory === 'all' && specials.length > 0 && (
          <section id="specials" className="space-y-4">
            <div className="flex items-end justify-between">
              <div>
                <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-600">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Chef Curated</span>
                </div>
                <h2 className="font-display text-2xl sm:text-3xl font-black text-stone-900 tracking-tight">
                  Today's Specials
                </h2>
              </div>
              <span className="text-xs text-stone-500 font-medium">Freshly prepared daily</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
              {specials.map((food) => (
                <FoodCard
                  key={food.id}
                  foodItem={food}
                  onImageClick={handleOpenLightbox}
                  currency={settings.currency || 'Rs.'}
                />
              ))}
            </div>
          </section>
        )}

        {/* POPULAR DISHES SECTION */}
        {!searchQuery && selectedCategory === 'all' && populars.length > 0 && (
          <section className="space-y-4">
            <div className="flex items-end justify-between">
              <div>
                <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-600">
                  <Flame className="w-3.5 h-3.5 text-orange-500" />
                  <span>Customer Favorites</span>
                </div>
                <h2 className="font-display text-2xl sm:text-3xl font-black text-stone-900 tracking-tight">
                  Popular Dishes
                </h2>
              </div>
              <span className="text-xs text-stone-500 font-medium">Most ordered at {settings.restaurantName || 'FOODY'}</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
              {populars.slice(0, 4).map((food) => (
                <FoodCard
                  key={food.id}
                  foodItem={food}
                  onImageClick={handleOpenLightbox}
                  currency={settings.currency || 'Rs.'}
                />
              ))}
            </div>
          </section>
        )}

        {/* MAIN FOOD MENU GRID / SEARCH RESULTS */}
        <section id="full-menu" className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2 border-b border-stone-200/80 pb-3">
            <div>
              <h2 className="font-display text-2xl sm:text-3xl font-black text-stone-900 tracking-tight">
                {searchQuery
                  ? `Search Results for "${searchQuery}"`
                  : selectedCategory === 'all'
                  ? 'All Menu Dishes'
                  : categories.find((c) => c.id === selectedCategory)?.name || 'Menu'}
              </h2>
              <p className="text-xs sm:text-sm text-stone-500 mt-0.5">
                {filteredFood.length} {filteredFood.length === 1 ? 'dish available' : 'dishes available'}
              </p>
            </div>

            {/* Quick Category indicator */}
            {selectedCategory !== 'all' && (
              <button
                onClick={() => setSelectedCategory('all')}
                className="text-xs font-bold text-amber-600 hover:text-amber-700 self-start sm:self-auto cursor-pointer"
              >
                ← View All Categories
              </button>
            )}
          </div>

          {filteredFood.length === 0 ? (
            <div className="py-16 text-center rounded-3xl bg-white border border-stone-200 p-8">
              <div className="w-16 h-16 rounded-full bg-amber-50 text-amber-600 mx-auto flex items-center justify-center mb-3">
                <UtensilsCrossed className="w-8 h-8" />
              </div>
              <h3 className="font-display text-lg font-bold text-stone-800">No dishes found</h3>
              <p className="text-xs sm:text-sm text-stone-500 max-w-sm mx-auto mt-1">
                We couldn't find any meals or desserts matching your search. Try another food keyword or clear filters.
              </p>
              <button
                onClick={() => {
                  setSearchQuery('');
                  setSelectedCategory('all');
                }}
                className="mt-4 px-4 py-2 rounded-xl bg-amber-500 text-stone-950 font-bold text-xs hover:bg-amber-400 cursor-pointer"
              >
                Clear Search & Show All
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
              {filteredFood.map((food) => (
                <FoodCard
                  key={food.id}
                  foodItem={food}
                  onImageClick={handleOpenLightbox}
                  currency={settings.currency || 'Rs.'}
                />
              ))}
            </div>
          )}
        </section>

      </main>

      {/* Persistent Floating QR Scanner Popup Button — Customer Takeaway Page Only */}
      {!isTableLocked && !isAdminDashboardOpen && !isAdminLoginOpen && (
        <button
          type="button"
          onClick={() => setIsQrScannerOpen(true)}
          aria-label="Scan Table QR Code"
          className={`fixed right-4 sm:right-6 z-40 flex items-center gap-2 px-4 py-3 rounded-2xl bg-stone-950 hover:bg-stone-900 text-amber-400 border border-amber-500/50 shadow-xl hover:shadow-2xl active:scale-95 transition-all cursor-pointer ${
            cartCount > 0 ? 'bottom-22 md:bottom-6' : 'bottom-5 md:bottom-6'
          }`}
        >
          <span className="w-8 h-8 rounded-xl bg-amber-500 text-stone-950 flex items-center justify-center shrink-0">
            <QrCode className="w-4.5 h-4.5" />
          </span>
          <span className="text-xs font-black tracking-tight text-white whitespace-nowrap">
            Scan Table QR
          </span>
        </button>
      )}

      {/* Floating Bottom Bar on Mobile (Under 15% sticky cap) */}
      {cartCount > 0 && (
        <aside
          aria-label="Current order summary"
          className="md:hidden fixed bottom-3 inset-x-3 z-40 p-3 rounded-2xl bg-stone-900 text-white shadow-xl flex items-center justify-between border border-stone-800 animate-in slide-in-from-bottom-3 duration-200"
        >
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-amber-500 text-stone-950 font-black text-sm flex items-center justify-center">
              {cartCount}
            </div>
            <div>
              <span className="text-[10px] text-stone-400 uppercase font-bold block">
                {isTableLocked
                  ? (tableNumber ? tableNumber.replace(/[^0-9]/g, '').replace(/^0+/, '') || tableNumber.replace(/[^0-9]/g, '') || tableNumber : '')
                  : 'Takeaway Pickup'}
              </span>
              <span className="text-sm font-bold text-amber-400 tabular-nums">
                {settings.currency || 'Rs.'} {cartTotal.toLocaleString('en-US')}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setIsCartOpen(true)}
              className={`py-2 px-3 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-200 font-bold text-xs transition-colors cursor-pointer ${
                isMobileCartBumping ? 'animate-cart-feedback ring-2 ring-amber-400/70' : ''
              }`}
            >
              Cart
            </button>
            <button
              onClick={() => setIsCheckoutOpen(true)}
              className="py-2 px-3.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 font-black text-xs flex items-center gap-1 shadow-md active:scale-95 transition-all cursor-pointer"
            >
              <span>Checkout</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </aside>
      )}

      {/* Footer */}
      <footer className="mt-16 bg-white border-t border-stone-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
            
            {/* Col 1: Brand Info */}
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <img
                  src={settings.logoUrl || '/assets/restaurant/image_4d0e4080.png'}
                  alt={`${settings.restaurantName || 'FOODY'} Logo`}
                  className="w-10 h-10 object-contain"
                />
                <div>
                  <span className="font-display text-xl font-black text-amber-500 leading-none block">
                    {settings.restaurantName || 'FOODY'}
                  </span>
                  <span className="text-[10px] text-stone-400 uppercase tracking-widest block truncate max-w-[200px]">
                    {settings.tagline || 'Restaurant & Ice Cream'}
                  </span>
                </div>
              </div>
              <p className="text-xs text-stone-500 leading-relaxed">
                {settings.tagline || 'Fresh Food, Delicious Moments.'} Authentic Sri Lankan kottu, aromatic fried rice, crispy hoppers, and artisanal ice cream sundaes.
              </p>
            </div>

            {/* Col 2: Table Ordering Info */}
            <div className="space-y-2">
              <h4 className="font-display font-bold text-sm text-stone-900">QR Table Ordering</h4>
              <p className="text-xs text-stone-500 leading-relaxed">
                Each dining table has its own dedicated QR code. Scan your table's code on arrival to view the menu, select items, and submit orders directly to WhatsApp.
              </p>
              <div className="flex items-center gap-1.5 text-xs text-amber-800 font-semibold pt-1">
                <UtensilsCrossed className="w-3.5 h-3.5 text-amber-600" />
                <span>
                  {isTableLocked
                    ? `Ordering for Table ${tableNumber} (QR Verified)`
                    : 'Online Ordering: Takeaway / Counter Pickup (Scan QR to Dine In)'}
                </span>
              </div>
            </div>

            {/* Col 3: Contact & WhatsApp */}
            <div className="space-y-2">
              <h4 className="font-display font-bold text-sm text-stone-900">Contact & Orders</h4>
              <div className="text-xs text-stone-600 space-y-1.5">
                <div className="flex items-center gap-2">
                  <MessageSquare className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>WhatsApp: <strong>{settings.whatsappInternational || settings.whatsappNumber || '+94 72 804 4969'}</strong></span>
                </div>
                {settings.contactPhone && (
                  <div className="flex items-center gap-2">
                    <Phone className="w-4 h-4 text-stone-400 shrink-0" />
                    <span>Phone: <strong>{settings.contactPhone}</strong></span>
                  </div>
                )}
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4 text-stone-400 shrink-0" />
                  <span>Open: {settings.openingHours || '7:00 AM – 11:00 PM Daily'}</span>
                </div>
                <div className="flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-stone-400 shrink-0" />
                  <span>{settings.contactAddress || 'Colombo, Sri Lanka'}</span>
                </div>
              </div>
            </div>

            {/* Col 4: Freshness & Kitchen Promise (Customer Facing) */}
            <div className="space-y-3">
              <h4 className="font-display font-bold text-sm text-stone-900">Our Kitchen Promise</h4>
              <p className="text-xs text-stone-500 leading-relaxed">
                Made to order with freshest farm ingredients and authentic Sri Lankan spices. Savor our hot kottu, hoppers, and rich ice creams.
              </p>
              <div className="space-y-1.5 text-xs text-stone-600">
                <div className="flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
                  <span>100% Fresh & Authentic Cuisine</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
                  <span>Handcrafted Kottu & Hoppers</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
                  <span>Artisanal Gelato & Sundaes</span>
                </div>
              </div>
            </div>

          </div>

          <div className="mt-8 pt-6 border-t border-stone-100 flex flex-col sm:flex-row items-center justify-between text-xs text-stone-400 gap-2">
            <p>© {new Date().getFullYear()} {settings.restaurantName || 'FOODY'} Restaurant. All rights reserved.</p>
            <div className="flex items-center gap-2 flex-wrap">
              <a
                href="/chef/login"
                className="hover:text-amber-600 transition-colors font-medium"
              >
                Kitchen KDS
              </a>
              <span>•</span>
              <a
                href="/waiter/login"
                className="hover:text-amber-600 transition-colors font-medium"
              >
                Waiter Station
              </a>
              <span>•</span>
              <button
                onClick={() => setIsCustomerPortalOpen(true)}
                className="hover:text-amber-600 transition-colors font-medium cursor-pointer"
              >
                Customer Account & Loyalty
              </button>
              <span>•</span>
              <p>Currency: {settings.currencyCode || 'LKR'} ({settings.currency || 'Rs.'})</p>
            </div>
          </div>
        </div>
      </footer>

      {/* Cart Drawer */}
      <CartDrawer settings={settings} />

      {/* Checkout Modal */}
      <CheckoutModal
        settings={settings}
        tables={tables}
        onOrderSuccess={handleOrderSuccess}
        onCustomerPhoneEntered={handleCustomerPhoneEntered}
      />

      {/* Table & Dining Option Selector Modal */}
      <TableSelectorModal
        isOpen={isTableSelectorOpen}
        onClose={() => setIsTableSelectorOpen(false)}
        tables={tables}
        onOpenQrScanner={() => {
          setIsTableSelectorOpen(false);
          setIsQrScannerOpen(true);
        }}
      />

      {/* Takeaway-Only QR Code Scanner Popup Modal */}
      <QrScannerModal
        isOpen={isQrScannerOpen && !isTableLocked}
        onClose={() => setIsQrScannerOpen(false)}
        onTableVerified={handleQrScanVerified}
      />

      {/* Real-Time Customer Order Tracking Modal (Section 5: Direct website tracking without WhatsApp) */}
      <OrderTrackingModal
        isOpen={isOrderTrackingOpen}
        onClose={() => setIsOrderTrackingOpen(false)}
        trackingTokenOrId={trackingTokenOrId || successOrder?.trackingToken || successOrder?.id || null}
        initialOrder={successOrder}
        currency={settings.currency || 'Rs.'}
        settings={settings}
        onOrderUpdated={(updated) => {
          if (updated.orderType === 'Dine In' && updated.paymentStatus === 'paid') {
            handlePaidDineInReset(updated);
            return;
          }
          setSuccessOrder((prev) => (prev && prev.id === updated.id ? updated : prev));
        }}
      />

      {/* Food Image Lightbox View (Click food image to view big) */}
      <ImageLightboxModal
        foodItem={selectedLightboxFood}
        isOpen={isLightboxOpen}
        onClose={() => setIsLightboxOpen(false)}
        currency={settings.currency || 'Rs.'}
      />

      {/* Interactive Food Details & Customization Popup */}
      <FoodDetailsModal
        isOpen={isFoodDetailsOpen}
        onClose={closeFoodDetails}
        foodItem={activeCustomizingFood}
        initialCartItem={activeEditingCartItem}
        onAddToCart={addCustomizedToCart}
        currency={settings.currency || 'Rs.'}
      />

      {/* Table Reservation Modal with Food Preordering */}
      <TableReservationModal
        isOpen={isReservationModalOpen}
        onClose={() => setIsReservationModalOpen(false)}
        tables={tables}
        foodItems={foodItems}
      />

      {/* Customer Portal: Order history, Paid/Unpaid bills, Receipts & Loyalty points */}
      <CustomerPortalModal
        isOpen={isCustomerPortalOpen}
        onClose={() => setIsCustomerPortalOpen(false)}
        initialPhone={myOrderPhone}
        onTrackOrder={(orderId: string) => {
          setTrackingTokenOrId(orderId);
          setIsOrderTrackingOpen(true);
          setIsCustomerPortalOpen(false);
        }}
      />

      {/* Admin Login Dialog (Accessed via /sivakajee) */}
      <AdminLoginModal
        isOpen={isAdminLoginOpen}
        onClose={handleCloseAdminLogin}
        onLoginSuccess={handleAdminLoginSuccess}
      />

      {/* Admin Dashboard */}
      <AdminDashboard
        isOpen={isAdminDashboardOpen}
        onClose={() => {
          setIsAdminDashboardOpen(false);
          if (
            window.location.pathname.toLowerCase().includes('sivakajee') ||
            window.location.hash.toLowerCase().includes('sivakajee') ||
            window.location.search.toLowerCase().includes('sivakajee')
          ) {
            window.history.pushState(null, '', '/');
          }
        }}
        onLogout={handleAdminLogout}
      />

    </div>
  );
}

export default function App() {
  const isChefPath = () => {
    const path = window.location.pathname.toLowerCase();
    const hash = window.location.hash.toLowerCase();
    const search = window.location.search.toLowerCase();
    return path.includes('chef') || hash.includes('chef') || search.includes('chef');
  };

  const isWaiterPath = () => {
    const path = window.location.pathname.toLowerCase();
    const hash = window.location.hash.toLowerCase();
    const search = window.location.search.toLowerCase();
    return path.includes('waiter') || hash.includes('waiter') || search.includes('waiter');
  };

  const [currentRoute, setCurrentRoute] = useState<'customer' | 'chef' | 'waiter'>(() => {
    if (isChefPath()) return 'chef';
    if (isWaiterPath()) return 'waiter';
    return 'customer';
  });

  const [currentChef, setCurrentChef] = useState<ChefUser | null>(null);
  const [chefAuthChecked, setChefAuthChecked] = useState(false);

  const [currentWaiter, setCurrentWaiter] = useState<WaiterUser | null>(null);
  const [waiterAuthChecked, setWaiterAuthChecked] = useState(false);

  useEffect(() => {
    const handleRouteChange = () => {
      if (isChefPath()) {
        setCurrentRoute('chef');
      } else if (isWaiterPath()) {
        setCurrentRoute('waiter');
      } else {
        setCurrentRoute('customer');
      }
    };

    window.addEventListener('popstate', handleRouteChange);
    window.addEventListener('hashchange', handleRouteChange);
    return () => {
      window.removeEventListener('popstate', handleRouteChange);
      window.removeEventListener('hashchange', handleRouteChange);
    };
  }, []);

  useEffect(() => {
    verifyChefAuth()
      .then((res) => {
        if (res.authenticated && res.chef) {
          setCurrentChef(res.chef);
        } else {
          setCurrentChef(null);
        }
      })
      .catch(() => {
        setCurrentChef(null);
      })
      .finally(() => {
        setChefAuthChecked(true);
      });
  }, []);

  useEffect(() => {
    verifyWaiterAuth()
      .then((res) => {
        if (res.authenticated && res.waiter) {
          setCurrentWaiter(res.waiter);
        } else {
          setCurrentWaiter(null);
        }
      })
      .catch(() => {
        setCurrentWaiter(null);
      })
      .finally(() => {
        setWaiterAuthChecked(true);
      });
  }, []);

  const handleChefLoginSuccess = (chef: ChefUser) => {
    setCurrentChef(chef);
    window.history.pushState(null, '', '/chef/dashboard');
  };

  const handleChefLogout = () => {
    chefLogout();
    setCurrentChef(null);
    window.history.pushState(null, '', '/chef/login');
  };

  const handleWaiterLoginSuccess = (waiter: WaiterUser) => {
    setCurrentWaiter(waiter);
    window.history.pushState(null, '', '/waiter/dashboard');
  };

  const handleWaiterLogout = () => {
    waiterLogout();
    setCurrentWaiter(null);
    window.history.pushState(null, '', '/waiter/login');
  };

  const handleNavigateToCustomer = () => {
    setCurrentRoute('customer');
    window.history.pushState(null, '', '/');
  };

  if (currentRoute === 'chef') {
    if (!chefAuthChecked) {
      return (
        <div className="min-h-screen bg-[#FAF8F5] flex flex-col items-center justify-center text-stone-600">
          <div className="w-10 h-10 border-3 border-amber-500 border-t-transparent rounded-full animate-spin mb-3" />
          <p className="text-xs font-semibold text-stone-600">Connecting to FOODY Kitchen...</p>
        </div>
      );
    }

    if (currentChef) {
      return (
        <ChefDashboard
          currentChef={currentChef}
          onLogout={handleChefLogout}
          onNavigateCustomerMenu={handleNavigateToCustomer}
        />
      );
    }

    return (
      <ChefLogin
        onLoginSuccess={handleChefLoginSuccess}
        onNavigateHome={handleNavigateToCustomer}
      />
    );
  }

  if (currentRoute === 'waiter') {
    if (!waiterAuthChecked) {
      return (
        <div className="min-h-screen bg-[#FAF8F5] flex flex-col items-center justify-center text-stone-600">
          <div className="w-10 h-10 border-3 border-amber-500 border-t-transparent rounded-full animate-spin mb-3" />
          <p className="text-xs font-semibold text-stone-600">Connecting to FOODY Waiter Station...</p>
        </div>
      );
    }

    if (currentWaiter) {
      return (
        <WaiterDashboard
          currentWaiter={currentWaiter}
          onLogout={handleWaiterLogout}
          onNavigateCustomerMenu={handleNavigateToCustomer}
        />
      );
    }

    return (
      <WaiterLogin
        onLoginSuccess={handleWaiterLoginSuccess}
        onNavigateHome={handleNavigateToCustomer}
      />
    );
  }

  return (
    <CartProvider>
      <RestaurantContent />
    </CartProvider>
  );
}
