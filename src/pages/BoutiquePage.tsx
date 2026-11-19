import {type ChangeEvent, useEffect, useMemo, useRef, useState} from "react";
import {Button} from "../components/ui/Button";
import {Input} from "../components/ui/Input";
import {useLocale} from "../i18n/LocaleProvider";
import {createTicket} from "../services/ticketsService";
import {isOwnerRole, useUserRole} from "../auth/useUserRole";
import {useCurrentUser} from "../auth/hooks";
import {
  createShopProduct,
  deleteShopProduct,
  listOwnerAvailabilitySlots,
  listShopProducts,
  updateShopProduct,
  type OwnerAvailabilitySlot,
  type ShopCategory,
  type ShopProduct
} from "../services/shopCatalogService";
import {createClientNotification} from "../services/clientProfileNotifications";

type PaymentMethod = "carte" | "cheque" | "virement";
type DeliveryMode = "bureau" | "client";
type BoutiqueTab = "boutique" | "mes-commandes" | "gestion";

interface CartItem {
  product: ShopProduct;
  quantity: number;
}

interface OrderRecord {
  id: string;
  createdAt: string;
  itemCount: number;
  total: number;
  payment: PaymentMethod;
  delivery: DeliveryMode;
}

const TAX_RATE = 0.14975;
const CATEGORIES: Array<"all" | ShopCategory> = [
  "all",
  "access_control",
  "intercom",
  "hardware",
  "surveillance"
];

function formatCad(value: number): string {
  return new Intl.NumberFormat("fr-CA", {
    style: "currency",
    currency: "CAD"
  }).format(value);
}

function categoryLabel(category: "all" | ShopCategory, t: (fr: string, en: string) => string): string {
  if (category === "all") return t("Tous", "All");
  if (category === "access_control") return t("Controle d'acces", "Access control");
  if (category === "intercom") return t("Interphone", "Intercom");
  if (category === "hardware") return t("Quincaillerie", "Hardware");
  return t("Surveillance", "Surveillance");
}

export function BoutiquePage(): JSX.Element {
  const {t} = useLocale();
  const {role} = useUserRole();
  const user = useCurrentUser();
  const canManageShop = isOwnerRole(role);

  const [activeTab, setActiveTab] = useState<BoutiqueTab>("boutique");
  const [search, setSearch] = useState("");
  const [activeCategory, setActiveCategory] = useState<"all" | ShopCategory>("all");

  const [products, setProducts] = useState<ShopProduct[]>([]);
  const [availabilitySlots, setAvailabilitySlots] = useState<OwnerAvailabilitySlot[]>([]);
  const [isLoadingCatalog, setIsLoadingCatalog] = useState(true);

  const [cart, setCart] = useState<CartItem[]>([]);
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [isPlacingOrder, setIsPlacingOrder] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);

  const [deliveryMode, setDeliveryMode] = useState<DeliveryMode>("bureau");
  const [addressLabel, setAddressLabel] = useState("Bureau principal");
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("Montreal");
  const [postalCode, setPostalCode] = useState("H2X 1Y4");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("carte");
  const [notes, setNotes] = useState("");

  const [orderHistory, setOrderHistory] = useState<OrderRecord[]>([]);

  const [productEditId, setProductEditId] = useState<string | null>(null);
  const [productNameFr, setProductNameFr] = useState("");
  const [productNameEn, setProductNameEn] = useState("");
  const [productCategory, setProductCategory] = useState<ShopCategory>("access_control");
  const [productPrice, setProductPrice] = useState("");
  const [productImage, setProductImage] = useState("");
  const [productFallbackImage, setProductFallbackImage] = useState("/images/products/fallback.svg");
  const productImagePickerRef = useRef<HTMLInputElement>(null);

  const [ownerFeedback, setOwnerFeedback] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const load = async (): Promise<void> => {
      setIsLoadingCatalog(true);
      try {
        const [catalog, slots] = await Promise.all([
          listShopProducts(),
          listOwnerAvailabilitySlots()
        ]);
        if (cancelled) return;
        setProducts(catalog);
        setAvailabilitySlots(slots);
      } catch (error) {
        if (cancelled) return;
        setOwnerFeedback(t("Erreur de chargement boutique.", "Failed to load shop data."));
      } finally {
        if (!cancelled) {
          setIsLoadingCatalog(false);
        }
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, [t]);

  const filteredProducts = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return products.filter((product) => {
      const categoryMatch = activeCategory === "all" ? true : product.category === activeCategory;
      const searchMatch = needle
        ? `${product.nameFr} ${product.nameEn}`.toLowerCase().includes(needle)
        : true;
      return categoryMatch && searchMatch;
    });
  }, [activeCategory, products, search]);

  const subtotal = useMemo(
    () => cart.reduce((sum, item) => sum + item.product.price * item.quantity, 0),
    [cart]
  );
  const taxes = subtotal * TAX_RATE;
  const total = subtotal + taxes;

  const displayProductName = (product: ShopProduct): string => t(product.nameFr, product.nameEn);

  const addToCart = (product: ShopProduct): void => {
    setCart((prev) => {
      const existing = prev.find((item) => item.product.id === product.id);
      if (existing) {
        return prev.map((item) =>
          item.product.id === product.id
            ? {...item, quantity: item.quantity + 1}
            : item
        );
      }
      return [...prev, {product, quantity: 1}];
    });
  };

  const changeQuantity = (productId: string, delta: number): void => {
    setCart((prev) =>
      prev
        .map((item) =>
          item.product.id === productId
            ? {...item, quantity: item.quantity + delta}
            : item
        )
        .filter((item) => item.quantity > 0)
    );
  };

  const resetProductForm = (): void => {
    setProductEditId(null);
    setProductNameFr("");
    setProductNameEn("");
    setProductCategory("access_control");
    setProductPrice("");
    setProductImage("");
    setProductFallbackImage("/images/products/fallback.svg");
  };

  const handleSaveProduct = async (): Promise<void> => {
    const parsedPrice = Number(productPrice);
    if (!productNameFr.trim() || !productNameEn.trim() || !Number.isFinite(parsedPrice) || parsedPrice <= 0) {
      setOwnerFeedback(t("Veuillez completer le produit correctement.", "Please complete product fields correctly."));
      return;
    }

    try {
      if (productEditId) {
        const updated = await updateShopProduct(productEditId, {
          nameFr: productNameFr.trim(),
          nameEn: productNameEn.trim(),
          category: productCategory,
          price: parsedPrice,
          image: productImage.trim() || "/images/products/fallback.svg",
          fallbackImage: productFallbackImage.trim() || "/images/products/fallback.svg"
        });
        setProducts((current) => current.map((product) => (product.id === updated.id ? updated : product)));
        createClientNotification({
          type: "system",
          titleFr: "Boutique mise a jour",
          titleEn: "Shop updated",
          messageFr: `Le produit ${updated.nameFr} a ete mis a jour.`,
          messageEn: `Product ${updated.nameEn} has been updated.`
        });
        setOwnerFeedback(t("Produit mis a jour.", "Product updated."));
      } else {
        const created = await createShopProduct({
          nameFr: productNameFr.trim(),
          nameEn: productNameEn.trim(),
          category: productCategory,
          price: parsedPrice,
          image: productImage.trim() || "/images/products/fallback.svg",
          fallbackImage: productFallbackImage.trim() || "/images/products/fallback.svg"
        });
        setProducts((current) => [created, ...current]);
        createClientNotification({
          type: "system",
          titleFr: "Nouveau produit boutique",
          titleEn: "New shop product",
          messageFr: `Un nouveau produit est disponible: ${created.nameFr}.`,
          messageEn: `A new product is available: ${created.nameEn}.`
        });
        setOwnerFeedback(t("Produit ajoute.", "Product added."));
      }
      resetProductForm();
    } catch (error) {
      setOwnerFeedback(t("Erreur lors de l'enregistrement du produit.", "Failed to save product."));
    }
  };

  const handleEditProduct = (product: ShopProduct): void => {
    setProductEditId(product.id);
    setProductNameFr(product.nameFr);
    setProductNameEn(product.nameEn);
    setProductCategory(product.category);
    setProductPrice(String(product.price));
    setProductImage(product.image);
    setProductFallbackImage(product.fallbackImage);
  };

  const handleDeleteProduct = async (productId: string): Promise<void> => {
    try {
      const target = products.find((product) => product.id === productId);
      await deleteShopProduct(productId);
      setProducts((current) => current.filter((product) => product.id !== productId));
      setCart((current) => current.filter((item) => item.product.id !== productId));
      if (target) {
        createClientNotification({
          type: "system",
          titleFr: "Produit retire",
          titleEn: "Product removed",
          messageFr: `Le produit ${target.nameFr} n'est plus disponible.`,
          messageEn: `Product ${target.nameEn} is no longer available.`
        });
      }
      setOwnerFeedback(t("Produit supprime.", "Product deleted."));
    } catch (error) {
      setOwnerFeedback(t("Erreur lors de la suppression du produit.", "Failed to delete product."));
    }
  };

  const handlePickProductImage = (): void => {
    productImagePickerRef.current?.click();
  };

  const handleProductImageSelected = (event: ChangeEvent<HTMLInputElement>): void => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) {
      return;
    }

    const supportedTypes = ["image/png", "image/jpeg", "image/webp"];
    if (!supportedTypes.includes(file.type)) {
      setOwnerFeedback(t("Format non supporte. Utilisez PNG, JPG ou WEBP.", "Unsupported format. Use PNG, JPG, or WEBP."));
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === "string" ? reader.result : "";
      if (!result) {
        setOwnerFeedback(t("Impossible de charger l'image.", "Unable to load image."));
        return;
      }

      setProductImage(result);
      setOwnerFeedback(t("Image importee depuis vos fichiers.", "Image imported from your files."));
    };
    reader.onerror = () => {
      setOwnerFeedback(t("Erreur de lecture du fichier image.", "Failed reading image file."));
    };
    reader.readAsDataURL(file);
  };

  const confirmOrder = async (): Promise<void> => {
    if (cart.length === 0) {
      return;
    }
    setIsPlacingOrder(true);
    setCheckoutError(null);
    const orderId = `CMD-${Date.now().toString().slice(-6)}`;

    try {
      await createTicket({
        title: `${t("Boutique", "Shop")} - ${orderId}`,
        customer_name:
          (user?.user_metadata.full_name as string | undefined)
          ?? user?.email?.split("@")[0]
          ?? t("Client invite", "Guest client"),
        customer_email: user?.email ?? null,
        description: [
          `${t("Commande", "Order")}: ${orderId}`,
          `${t("Client", "Client")}: ${
            ((user?.user_metadata.full_name as string | undefined)
            ?? user?.email
            ?? t("Invite", "Guest"))
          }`,
          `${t("Livraison", "Delivery")}: ${deliveryMode === "bureau" ? t("Bureau", "Office") : t("Client", "Client")}`,
          `${t("Adresse", "Address")}: ${addressLabel}, ${address}, ${city}, ${postalCode}`,
          `${t("Paiement", "Payment")}: ${paymentMethod}`,
          `${t("Articles", "Items")}:`,
          ...cart.map((item) =>
            `- ${item.quantity} x ${displayProductName(item.product)} (${formatCad(item.product.price)})`
          ),
          `${t("Sous-total", "Subtotal")}: ${formatCad(subtotal)}`,
          `${t("Taxes (TPS+TVQ 14.975%)", "Taxes (GST+QST 14.975%)")}: ${formatCad(taxes)}`,
          `${t("Total", "Total")}: ${formatCad(total)}`,
          `${t("Notes", "Notes")}: ${notes || t("Aucune", "None")}`
        ].join("\n"),
        priority: "medium",
        due_date: null
      });

      setOrderHistory((prev) => [
        {
          id: orderId,
          createdAt: new Date().toISOString(),
          itemCount: cart.reduce((sum, item) => sum + item.quantity, 0),
          total,
          payment: paymentMethod,
          delivery: deliveryMode
        },
        ...prev
      ]);
      setCart([]);
      setNotes("");
      setIsCheckoutOpen(false);
      setActiveTab("mes-commandes");
    } catch (error) {
      setCheckoutError(error instanceof Error ? error.message : "Order error.");
    } finally {
      setIsPlacingOrder(false);
    }
  };

  return (
    <section className="boutique-page stack">
      <div className="boutique-header">
        <h2>{t("Boutique", "Shop")}</h2>
        <p>{t("Parcourez et achetez nos produits", "Browse and buy our products")}</p>
      </div>

      <div className="boutique-top-controls">
        <div className="boutique-tabs">
          <button className={activeTab === "boutique" ? "is-active" : ""} type="button" onClick={() => setActiveTab("boutique")}>{t("Boutique", "Shop")}</button>
          <button className={activeTab === "mes-commandes" ? "is-active" : ""} type="button" onClick={() => setActiveTab("mes-commandes")}>{t("Mes commandes", "My orders")}</button>
          {canManageShop ? (
            <button className={activeTab === "gestion" ? "is-active" : ""} type="button" onClick={() => setActiveTab("gestion")}>{t("Gestion boutique", "Shop management")}</button>
          ) : null}
        </div>
        <Input placeholder={t("Rechercher un produit...", "Search for a product...")} value={search} onChange={(event) => setSearch(event.target.value)} />
      </div>

      {activeTab === "boutique" ? (
        <div className="category-grid">
          {CATEGORIES.map((category) => (
            <button key={category} className={activeCategory === category ? "category-pill is-active" : "category-pill"} type="button" onClick={() => setActiveCategory(category)}>
              {categoryLabel(category, t)}
            </button>
          ))}
        </div>
      ) : null}

      {activeTab === "gestion" && canManageShop ? (
        <div className="shop-management-layout">
          <section className="card stack shop-availability-card">
            <h3>{t("Gestion des produits", "Product management")}</h3>
            <div className="pm-bank-form-grid">
              <label className="field">
                <span>{t("Nom FR", "Name FR")}</span>
                <Input value={productNameFr} onChange={(event) => setProductNameFr(event.target.value)} />
              </label>
              <label className="field">
                <span>{t("Nom EN", "Name EN")}</span>
                <Input value={productNameEn} onChange={(event) => setProductNameEn(event.target.value)} />
              </label>
              <label className="field">
                <span>{t("Categorie", "Category")}</span>
                <select className="input" value={productCategory} onChange={(event) => setProductCategory(event.target.value as ShopCategory)}>
                  <option value="access_control">{categoryLabel("access_control", t)}</option>
                  <option value="intercom">{categoryLabel("intercom", t)}</option>
                  <option value="hardware">{categoryLabel("hardware", t)}</option>
                  <option value="surveillance">{categoryLabel("surveillance", t)}</option>
                </select>
              </label>
              <label className="field">
                <span>{t("Prix", "Price")}</span>
                <Input value={productPrice} onChange={(event) => setProductPrice(event.target.value)} />
              </label>
              <label className="field">
                <span>{t("Image produit", "Product image")}</span>
                <div className="shop-upload-field">
                  <div className="shop-upload-actions">
                    <Button type="button" className="shop-upload-btn is-compact" onClick={handlePickProductImage}>
                      {t("Choisir un fichier", "Choose file")}
                    </Button>
                    <span className={`shop-upload-status ${productImage ? "is-ready" : ""}`}>
                      {productImage ? t("Image chargee", "Image loaded") : t("Aucune image", "No image")}
                    </span>
                  </div>
                </div>
                <input
                  ref={productImagePickerRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  style={{display: "none"}}
                  onChange={handleProductImageSelected}
                />
              </label>
            </div>
            <div className="row">
              <Button onClick={() => void handleSaveProduct()}>{productEditId ? t("Mettre a jour", "Update") : t("Ajouter", "Add")}</Button>
              {productEditId ? <Button variant="secondary" onClick={resetProductForm}>{t("Annuler", "Cancel")}</Button> : null}
            </div>

            <div className="pm-bank-table pm-bank-table-compact">
              <div className="pm-bank-table-head">
                <span>{t("Produit", "Product")}</span><span>{t("Categorie", "Category")}</span><span>{t("Prix", "Price")}</span><span>{t("Image", "Image")}</span><span>{t("Actions", "Actions")}</span>
              </div>
              {products.map((product) => (
                <div key={product.id} className="pm-bank-table-row">
                  <span>{displayProductName(product)}</span>
                  <span>{categoryLabel(product.category, t)}</span>
                  <span>{formatCad(product.price)}</span>
                  <span className="muted">{product.image ? t("Definie", "Set") : t("Aucune", "None")}</span>
                  <div className="row">
                    <Button variant="secondary" onClick={() => handleEditProduct(product)}>{t("Modifier", "Edit")}</Button>
                    <Button variant="ghost" onClick={() => void handleDeleteProduct(product.id)}>{t("Supprimer", "Delete")}</Button>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {ownerFeedback ? <p className="feedback-ok">{ownerFeedback}</p> : null}
        </div>
      ) : (
        <div className="boutique-layout">
          <div>
            {activeTab === "boutique" ? (
              <>
                <div className="owner-availability-card">
                  <h3>{t("Disponibilites du service", "Service availability")}</h3>
                  {availabilitySlots.length === 0 ? (
                    <p className="muted">{t("Aucune disponibilite publiee pour le moment.", "No availability published yet.")}</p>
                  ) : (
                    <div className="stack">
                      {availabilitySlots.slice(0, 5).map((slot) => (
                        <div key={slot.id} className="tracking-row">
                          <strong>{slot.date}</strong>
                          <span>{slot.startTime} - {slot.endTime}</span>
                          <span className="muted">{slot.note || t("Sans note", "No note")}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
                <div className="product-grid">
                  {isLoadingCatalog ? (
                    <p className="muted">{t("Chargement...", "Loading...")}</p>
                  ) : (
                    filteredProducts.map((product) => (
                      <article key={product.id} className="product-card">
                        <img
                          src={product.image}
                          alt={displayProductName(product)}
                          onError={(event) => {
                            event.currentTarget.onerror = null;
                            event.currentTarget.src = product.fallbackImage;
                          }}
                        />
                        <div className="product-card-body">
                          <h3>{displayProductName(product)}</h3>
                          <p>{formatCad(product.price)}</p>
                          <Button onClick={() => addToCart(product)}>{t("Ajouter", "Add")}</Button>
                        </div>
                      </article>
                    ))
                  )}
                </div>
              </>
            ) : (
              <div className="orders-history">
                {orderHistory.length === 0 ? (
                  <p className="muted">{t("Aucune commande enregistree pour le moment.", "No orders recorded yet.")}</p>
                ) : (
                  orderHistory.map((order) => (
                    <article key={order.id} className="order-history-row">
                      <div>
                        <strong>{order.id}</strong>
                        <p className="muted">{new Date(order.createdAt).toLocaleString("fr-CA")}</p>
                      </div>
                      <span>{order.itemCount} {t("article(s)", "item(s)")}</span>
                      <span>{formatCad(order.total)}</span>
                      <span>{order.payment} · {order.delivery}</span>
                    </article>
                  ))
                )}
              </div>
            )}
          </div>

          <aside className="cart-panel">
            <h3>{t("Panier", "Cart")}</h3>
            {cart.length === 0 ? (
              <p className="muted">{t("Votre panier est vide.", "Your cart is empty.")}</p>
            ) : (
              <div className="stack">
                {cart.map((item) => (
                  <article key={item.product.id} className="cart-line">
                    <div>
                      <strong>{displayProductName(item.product)}</strong>
                      <p className="muted">{formatCad(item.product.price)}</p>
                    </div>
                    <div className="qty-controls">
                      <button onClick={() => changeQuantity(item.product.id, -1)} type="button">-</button>
                      <span>{item.quantity}</span>
                      <button onClick={() => changeQuantity(item.product.id, 1)} type="button">+</button>
                    </div>
                  </article>
                ))}
              </div>
            )}

            <div className="cart-summary">
              <div className="summary-row"><span>{t("Sous-total", "Subtotal")}</span><strong>{formatCad(subtotal)}</strong></div>
              <div className="summary-row"><span>{t("Taxes (TPS+TVQ 14.975%)", "Taxes (GST+QST 14.975%)")}</span><strong>{formatCad(taxes)}</strong></div>
              <div className="summary-row total"><span>{t("Total", "Total")}</span><strong>{formatCad(total)}</strong></div>
            </div>

            <button className="create-ticket-btn" type="button" disabled={cart.length === 0} onClick={() => setIsCheckoutOpen(true)}>
              {t("Passer la commande", "Place order")}
            </button>
          </aside>
        </div>
      )}

      {isCheckoutOpen ? (
        <div className="checkout-overlay" role="dialog" aria-modal="true">
          <div className="checkout-modal">
            <header>
              <h3>{t("Finaliser la commande", "Complete order")}</h3>
              <p>{t("Remplissez les informations de livraison et choisissez le mode de paiement", "Fill in delivery information and choose payment method")}</p>
            </header>

            <div className="stack">
              <div className="urgency-switch">
                <button className={deliveryMode === "bureau" ? "is-active" : ""} type="button" onClick={() => setDeliveryMode("bureau")}>{t("Livrer au bureau", "Deliver to office")}</button>
                <button className={deliveryMode === "client" ? "is-active" : ""} type="button" onClick={() => setDeliveryMode("client")}>{t("Livrer chez le client", "Deliver to client")}</button>
              </div>

              <p className="delivery-banner">{t("Des frais de manutention et transport sont applicables.", "Handling and transportation fees apply.")}</p>

              <section className="stack">
                <h4>{t("Adresse de livraison", "Delivery address")}</h4>
                <div className="service-grid-2">
                  <div className="field"><label>{t("Nom", "Name")}</label><Input value={addressLabel} onChange={(event) => setAddressLabel(event.target.value)} /></div>
                  <div className="field"><label>{t("Adresse", "Address")}</label><Input value={address} onChange={(event) => setAddress(event.target.value)} /></div>
                  <div className="field"><label>{t("Ville", "City")}</label><Input value={city} onChange={(event) => setCity(event.target.value)} /></div>
                  <div className="field"><label>{t("Code postal", "Postal code")}</label><Input value={postalCode} onChange={(event) => setPostalCode(event.target.value)} /></div>
                </div>
              </section>

              <section className="stack">
                <h4>{t("Paiement", "Payment")}</h4>
                <label className="payment-option"><input type="radio" name="payment" checked={paymentMethod === "carte"} onChange={() => setPaymentMethod("carte")} /><span>{t("Carte de credit", "Credit card")}</span></label>
                <label className="payment-option"><input type="radio" name="payment" checked={paymentMethod === "cheque"} onChange={() => setPaymentMethod("cheque")} /><span>{t("Cheque", "Check")}</span></label>
                <label className="payment-option"><input type="radio" name="payment" checked={paymentMethod === "virement"} onChange={() => setPaymentMethod("virement")} /><span>{t("Virement", "Bank transfer")}</span></label>
              </section>

              <section className="stack">
                <h4>{t("Notes", "Notes")}</h4>
                <textarea className="input" rows={3} placeholder={t("Instructions speciales (optionnel)", "Special instructions (optional)")} value={notes} onChange={(event) => setNotes(event.target.value)} />
              </section>
            </div>

            {checkoutError ? <p className="feedback-error">{checkoutError}</p> : null}

            <footer className="checkout-actions">
              <button className="dictation-btn" type="button" onClick={() => setIsCheckoutOpen(false)}>{t("Annuler", "Cancel")}</button>
              <button className="create-ticket-btn" type="button" onClick={() => void confirmOrder()} disabled={isPlacingOrder}>
                {isPlacingOrder ? t("Confirmation...", "Confirming...") : t("Confirmer la commande", "Confirm order")}
              </button>
            </footer>
          </div>
        </div>
      ) : null}
    </section>
  );
}
