import { useEffect, useMemo, useState } from "react";
import {
  ArrowDown,
  ArrowRight,
  Check,
  Eye,
  EyeOff,
  Heart,
  LockKeyhole,
  LoaderCircle,
  LogOut,
  Menu,
  Minus,
  Plus,
  Search,
  ShoppingBag,
  SlidersHorizontal,
  UserRound,
  X,
} from "lucide-react";
import { useDispatch, useSelector } from "react-redux";
import { addToCart, changeQuantity, clearCart, removeFromCart } from "./features/cart/cartSlice";
import { setUser } from "./features/auth/authSlice";
import { supabase, supabaseConfigured } from "./lib/supabase";
import { useGetProductsQuery, usePlaceOrderMutation } from "./services/shopApi";
import Button from "./components/ui/Button";

const categories = ["All", "Women", "Men", "Accessories", "New arrivals"];
const formatPrice = (amount) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(amount);

function App() {
  const dispatch = useDispatch();
  const { items } = useSelector((state) => state.cart);
  const { user, initialized } = useSelector((state) => state.auth);
  const { data: products = [], isLoading, error, refetch } = useGetProductsQuery(undefined, {
    skip: !user,
  });
  const [placeOrder, { isLoading: isOrdering }] = usePlaceOrderMutation();
  const [category, setCategory] = useState("All");
  const [search, setSearch] = useState("");
  const [cartOpen, setCartOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [authMode, setAuthMode] = useState("signin");
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [recoveryMode, setRecoveryMode] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [address, setAddress] = useState("");
  const [message, setMessage] = useState("");
  const [authBusy, setAuthBusy] = useState(false);
  const [liked, setLiked] = useState([]);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    localStorage.setItem("forma-cart", JSON.stringify(items));
  }, [items]);

  useEffect(() => {
    if (!supabase) {
      dispatch(setUser(null));
      return undefined;
    }
    let active = true;
    supabase.auth.getSession().then(({ data, error: sessionError }) => {
      if (sessionError) setMessage(sessionError.message);
      if (active) dispatch(setUser(data.session?.user ?? null));
    });
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY") setRecoveryMode(true);
      dispatch(setUser(session?.user ?? null));
    });
    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, [dispatch]);

  const filteredProducts = useMemo(() => {
    const query = search.trim().toLowerCase();
    return products.filter((product) => {
      const searchable = `${product.name} ${product.description} ${product.category}`.toLowerCase();
      const matchesQuery = !query || searchable.includes(query);
      const matchesCategory =
        category === "All" ||
        (category === "New arrivals" ? product.is_featured : product.category === category);
      return matchesQuery && matchesCategory;
    });
  }, [category, products, search]);

  const cartTotal = items.reduce((total, item) => total + item.price * item.quantity, 0);
  const cartCount = items.reduce((total, item) => total + item.quantity, 0);

  async function handleAuth(event) {
    event.preventDefault();
    if (!supabase) {
      setMessage("Add your Supabase URL and anon key to frontend/.env.local first.");
      return;
    }
    setAuthBusy(true);
    setMessage("");
    try {
      const result =
        authMode === "signin"
          ? await supabase.auth.signInWithPassword({ email: authEmail, password: authPassword })
          : await supabase.auth.signUp({ email: authEmail, password: authPassword });
      if (result.error) {
        setMessage(result.error.message);
      } else if (authMode === "signup" && !result.data.session) {
        setMessage("Check your inbox to confirm your email, then sign in.");
      } else {
        setAuthOpen(false);
        setAuthPassword("");
      }
    } catch (reason) {
      setMessage(reason instanceof Error ? reason.message : "We couldn’t connect to your account.");
    } finally {
      setAuthBusy(false);
    }
  }

  async function handlePasswordReset() {
    if (!supabase) {
      setMessage("Add your Supabase URL and anon key to frontend/.env.local first.");
      return;
    }
    if (!authEmail.trim()) {
      setMessage("Enter your email address first, and we’ll send you a reset link.");
      return;
    }
    setAuthBusy(true);
    setMessage("");
    try {
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(authEmail, {
        redirectTo: window.location.origin,
      });
      setMessage(resetError ? resetError.message : "If there’s an account for that email, a reset link is on its way.");
    } catch (reason) {
      setMessage(reason instanceof Error ? reason.message : "We couldn’t send the reset email.");
    } finally {
      setAuthBusy(false);
    }
  }

  async function handlePasswordUpdate(event) {
    event.preventDefault();
    if (!supabase) return;
    setAuthBusy(true);
    setMessage("");
    try {
      const { error: updateError } = await supabase.auth.updateUser({ password: newPassword });
      if (updateError) {
        setMessage(updateError.message);
      } else {
        setRecoveryMode(false);
        setNewPassword("");
        setMessage("Your password has been updated.");
      }
    } catch (reason) {
      setMessage(reason instanceof Error ? reason.message : "We couldn’t update your password.");
    } finally {
      setAuthBusy(false);
    }
  }

  async function handleCheckout(event) {
    event.preventDefault();
    setMessage("");
    try {
      const order = await placeOrder({
        shippingAddress: address,
        items: items.map(({ productId, quantity }) => ({ productId, quantity })),
      }).unwrap();
      dispatch(clearCart());
      setCheckoutOpen(false);
      setCartOpen(false);
      setAddress("");
      setMessage(`Order ${order.id.slice(0, 8)} is confirmed. Total: ${formatPrice(order.total_amount)}.`);
      refetch();
    } catch (reason) {
      setMessage(readApiError(reason));
    }
  }

  async function handleSignOut() {
    if (!supabase) return;
    const { error: signOutError } = await supabase.auth.signOut();
    setMessage(signOutError ? signOutError.message : "You have signed out.");
  }

  function addProduct(product) {
    dispatch(addToCart({
      productId: product.id,
      name: product.name,
      price: product.price,
      imageUrl: product.image_url,
    }));
    setMessage(`${product.name} added to your bag.`);
    window.setTimeout(() => setMessage(""), 2400);
  }

  function toggleLike(id) {
    setLiked((current) => current.includes(id) ? current.filter((entry) => entry !== id) : [...current, id]);
  }

  if (!initialized && supabaseConfigured) {
    return <AuthLoadingScreen />;
  }

  if (recoveryMode) {
    return (
      <PasswordRecoveryScreen
        password={newPassword}
        setPassword={setNewPassword}
        busy={authBusy}
        message={message}
        setMessage={setMessage}
        onSubmit={handlePasswordUpdate}
      />
    );
  }

  if (!user) {
    return (
      <LoginScreen
        mode={authMode}
        setMode={setAuthMode}
        email={authEmail}
        setEmail={setAuthEmail}
        password={authPassword}
        setPassword={setAuthPassword}
        showPassword={showPassword}
        setShowPassword={setShowPassword}
        busy={authBusy}
        message={message}
        setMessage={setMessage}
        onSubmit={handleAuth}
        onPasswordReset={handlePasswordReset}
      />
    );
  }

  return (
    <div className="fashion-store">
      <div className="promo-bar">
        <span>NEW SEASON, NEW YOU</span>
        <span>Extra 15% off your first order · Use code <strong>HELLO15</strong></span>
        <ArrowRight size={14} />
      </div>

      <header className="fashion-header">
        <button className="mobile-menu icon-button" onClick={() => setMobileMenuOpen(!mobileMenuOpen)} aria-label="Toggle menu">
          {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
        </button>
        <a className="fashion-logo" href="#" aria-label="Morrow home">morrow<span>.</span></a>
        <nav className={mobileMenuOpen ? "fashion-nav is-open" : "fashion-nav"} aria-label="Shop departments">
          <a href="#shop">New in</a>
          <a href="#shop">Women</a>
          <a href="#shop">Men</a>
          <a href="#shop">Accessories</a>
          <a className="sale-link" href="#shop">Sale</a>
        </nav>
        <label className="fashion-search">
          <Search size={17} />
          <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search styles, brands..." aria-label="Search products" />
          <kbd>⌘ K</kbd>
        </label>
        <div className="fashion-actions">
          {user ? (
            <button className="header-icon" onClick={handleSignOut} title={`Sign out ${user.email ?? ""}`} aria-label="Sign out"><LogOut size={19} /></button>
          ) : (
            <button className="header-icon" onClick={() => { setAuthOpen(true); setMessage(""); }} aria-label="Sign in"><UserRound size={20} /></button>
          )}
          <button className="header-icon favorite-shortcut" onClick={() => setMessage(liked.length ? `${liked.length} saved styles` : "Tap a heart to save your favourite styles.")} aria-label="Saved styles"><Heart size={20} /></button>
          <button className="header-icon bag-shortcut" onClick={() => setCartOpen(true)} aria-label={`Open bag, ${cartCount} items`}>
            <ShoppingBag size={20} /><span className="header-bag-count">{cartCount}</span>
          </button>
        </div>
      </header>

      {!supabaseConfigured && (
        <div className="setup-notice">
          <LockKeyhole size={15} /> Connect Supabase to load products and enable accounts. See the setup steps in README.
        </div>
      )}
      {!initialized && supabaseConfigured && <div className="sr-only" aria-live="polite">Checking your account…</div>}
      {message && !authOpen && !checkoutOpen && (
        <div className="fashion-toast" role="status">{message}<button onClick={() => setMessage("")} aria-label="Dismiss message"><X size={15} /></button></div>
      )}

      <main>
        <section className="fashion-hero">
          <img
            src="https://images.unsplash.com/photo-1529139574466-a303027c1d8b?auto=format&fit=crop&w=2000&q=85"
            alt="Model wearing a relaxed modern outfit"
          />
          <div className="fashion-hero-shade" />
          <div className="fashion-hero-copy">
            <span className="hero-kicker">The new season edit</span>
            <h1>Wear your<br /><em>own story.</em></h1>
            <p>Fresh shapes. Favourite textures.<br />Pieces that feel like you.</p>
            <a className="coral-button" href="#shop">Shop the collection <ArrowRight size={16} /></a>
          </div>
          <span className="hero-side-note">SPRING / SUMMER — 26</span>
          <div className="hero-pagination"><i className="active" /><i /><i /><span>01 — 03</span></div>
        </section>

        <section className="benefit-row" aria-label="Shopping benefits">
          <div><span className="benefit-icon">01</span><p><strong>Free shipping</strong><small>On orders over $75</small></p></div>
          <div><span className="benefit-icon">02</span><p><strong>Easy returns</strong><small>30 days to find your fit</small></p></div>
          <div><span className="benefit-icon">03</span><p><strong>Made with care</strong><small>Better pieces, less waste</small></p></div>
        </section>

        <section className="shop-section" id="shop">
          <div className="shop-heading">
            <div>
              <span className="shop-overline">Your next favourite</span>
              <h2>Find your <em>feel-good.</em></h2>
            </div>
            <a href="#shop" className="view-all">View all styles <ArrowRight size={16} /></a>
          </div>
          <div className="shop-toolbar">
            <div className="shop-categories" role="group" aria-label="Filter by category">
              {categories.map((entry) => (
                <button key={entry} className={category === entry ? "shop-category active" : "shop-category"} onClick={() => setCategory(entry)}>
                  {entry}
                </button>
              ))}
            </div>
            <button className="filter-button" onClick={() => setCategory("New arrivals")}><SlidersHorizontal size={15} /> Filters <span>+</span></button>
          </div>

          {isLoading ? (
            <div className="catalog-state">Finding your next favourite…</div>
          ) : error ? (
            <div className="catalog-state error-state">
              <span>We couldn’t reach the collection.</span>
              <button className="text-button" onClick={() => refetch()}>Try again <ArrowRight size={14} /></button>
              {!supabaseConfigured && <small>Add the Supabase settings in frontend/.env.local and run the database setup from README.</small>}
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="catalog-state">No styles found. Try another search or category.</div>
          ) : (
            <div className="fashion-grid">
              {filteredProducts.map((product, index) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  index={index}
                  liked={liked.includes(product.id)}
                  onLike={() => toggleLike(product.id)}
                  onAdd={() => addProduct(product)}
                />
              ))}
            </div>
          )}
          <button className="load-more" onClick={() => setCategory("All")}>Discover all pieces <ArrowDown size={16} /></button>
        </section>

        <section className="style-note">
          <div className="style-note-image">
            <img src="https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?auto=format&fit=crop&w=1000&q=85" alt="A confident street-style look in warm autumn tones" loading="lazy" />
          </div>
          <div className="style-note-copy">
            <span className="shop-overline">A little more you</span>
            <h2>Good style.<br /><em>Good feeling.</em></h2>
            <p>Not rules. Not trends. Just the pieces that make getting dressed feel like the best part of your day.</p>
            <a className="coral-button" href="#shop">Find your new favourite <ArrowRight size={16} /></a>
          </div>
          <span className="style-note-index">MORROW / 2026</span>
        </section>

        <section className="newsletter" id="newsletter">
          <div><span className="shop-overline">A note from us</span><h2>Good things, straight<br />to your <em>inbox.</em></h2></div>
          <form onSubmit={(event) => { event.preventDefault(); setMessage("You’re on the list. Keep an eye on your inbox."); }}>
            <label htmlFor="newsletter-email">New arrivals, little surprises, and 15% off your first order.</label>
            <div className="newsletter-input">
              <input id="newsletter-email" type="email" placeholder="Your email address" required />
              <button type="submit" aria-label="Subscribe"><ArrowRight size={18} /></button>
            </div>
            <small>By subscribing, you agree to receive the occasional note from Morrow.</small>
          </form>
        </section>
      </main>

      <footer className="fashion-footer">
        <a className="fashion-logo" href="#">morrow<span>.</span></a>
        <span>Good clothes. Good days. Your way.</span>
        <span>© Morrow Studio 2026</span>
      </footer>
      <div className="template-credit">
        <a className="template-credit-brand" href="https://shahrozkhan-devx.github.io/Launchly/#">Launchly</a>
        <p>
          Copyright © 2026 All rights reserved <span aria-hidden="true">|</span> This template is made with{" "}
          <a href="https://shahrozkhan-devx.github.io/Launchly/#">shahroz khan</a>
        </p>
        <nav aria-label="Template information">
          <a href="https://shahrozkhan-devx.github.io/Launchly/#">About</a>
          <a href="https://shahrozkhan-devx.github.io/Launchly/#">Privacy</a>
          <a href="https://shahrozkhan-devx.github.io/Launchly/#">Terms</a>
        </nav>
      </div>
      <nav className="mobile-bottom-nav" aria-label="Quick navigation">
        <a href="#"><span>⌂</span>Home</a>
        <a href="#shop"><Search size={18} />Explore</a>
        <button onClick={() => setMessage(liked.length ? `${liked.length} saved styles` : "Tap a heart to save your favourite styles.")}><Heart size={18} />Saved</button>
        <button onClick={() => user ? handleSignOut() : setAuthOpen(true)}><UserRound size={18} />Account</button>
        <button onClick={() => setCartOpen(true)}><ShoppingBag size={18} />Bag{cartCount > 0 && <b>{cartCount}</b>}</button>
      </nav>

      {cartOpen && (
        <div className="overlay" onMouseDown={(event) => { if (event.target === event.currentTarget) setCartOpen(false); }}>
          <aside className="side-panel" aria-label="Shopping bag">
            <div className="panel-heading">
              <div><span className="shop-overline">Your picks</span><h2>Your bag <span>({cartCount})</span></h2></div>
              <button className="icon-button" onClick={() => setCartOpen(false)} aria-label="Close bag"><X /></button>
            </div>
            {items.length === 0 ? (
              <div className="empty-bag"><ShoppingBag size={30} /><p>Your next favourite is out there.</p><button className="text-button" onClick={() => setCartOpen(false)}>Keep exploring <ArrowRight size={14} /></button></div>
            ) : (
              <>
                <div className="bag-items">
                  {items.map((item) => (
                    <div className="bag-item" key={item.productId}>
                      <img src={item.imageUrl} alt="" />
                      <div className="bag-item-details"><strong>{item.name}</strong><span>{formatPrice(item.price)}</span>
                        <div className="quantity-control">
                          <button onClick={() => dispatch(changeQuantity({ productId: item.productId, quantity: item.quantity - 1 }))} aria-label={`Remove one ${item.name}`}><Minus size={13} /></button>
                          <span>{item.quantity}</span>
                          <button onClick={() => dispatch(changeQuantity({ productId: item.productId, quantity: item.quantity + 1 }))} aria-label={`Add one ${item.name}`}><Plus size={13} /></button>
                          <button className="remove-item" onClick={() => dispatch(removeFromCart(item.productId))}>Remove</button>
                        </div>
                      </div>
                      <strong>{formatPrice(item.price * item.quantity)}</strong>
                    </div>
                  ))}
                </div>
                <div className="bag-summary">
                  <div><span>Subtotal</span><strong>{formatPrice(cartTotal)}</strong></div>
                  <small>Shipping calculated at checkout.</small>
                  <button className="solid-button" onClick={() => {
                    if (!user) { setCartOpen(false); setAuthOpen(true); setMessage("Sign in to complete your order."); }
                    else { setCartOpen(false); setCheckoutOpen(true); }
                  }}>Continue to checkout <ArrowRight size={16} /></button>
                </div>
              </>
            )}
          </aside>
        </div>
      )}

      {authOpen && (
        <Modal onClose={() => setAuthOpen(false)}>
          <div className="modal-content">
            <span className="shop-overline">{authMode === "signin" ? "Welcome back" : "Come on in"}</span>
            <h2>{authMode === "signin" ? "Sign in." : "Create your account."}</h2>
            <p>Save your favourites and keep your good finds together.</p>
            <form onSubmit={handleAuth} className="form-stack">
              <label>Email address<input type="email" value={authEmail} onChange={(event) => setAuthEmail(event.target.value)} autoComplete="email" required /></label>
              <label>Password<input type="password" value={authPassword} onChange={(event) => setAuthPassword(event.target.value)} autoComplete={authMode === "signin" ? "current-password" : "new-password"} minLength={6} required /></label>
              {message && <p className="form-message" role="alert">{message}</p>}
              <button className="solid-button" disabled={authBusy || !supabaseConfigured}>{authBusy ? "One moment…" : authMode === "signin" ? "Sign in" : "Create account"} <ArrowRight size={16} /></button>
            </form>
            <button className="switch-mode" onClick={() => { setAuthMode(authMode === "signin" ? "signup" : "signin"); setMessage(""); }}>
              {authMode === "signin" ? "New here? Create an account" : "Already have an account? Sign in"}
            </button>
          </div>
        </Modal>
      )}

      {checkoutOpen && (
        <Modal onClose={() => setCheckoutOpen(false)}>
          <div className="modal-content">
            <span className="shop-overline">Nearly yours</span>
            <h2>Where to?</h2>
            <p>Your order total is {formatPrice(cartTotal)}. Payment isn’t collected in this class project.</p>
            <form onSubmit={handleCheckout} className="form-stack">
              <label>Shipping address<textarea value={address} onChange={(event) => setAddress(event.target.value)} rows={3} maxLength={500} required placeholder="Street, city, postal code, country" /></label>
              {message && <p className="form-message" role="alert">{message}</p>}
              <button className="solid-button" disabled={isOrdering}>{isOrdering ? "Placing your order…" : "Place order"} <ArrowRight size={16} /></button>
            </form>
          </div>
        </Modal>
      )}
    </div>
  );
}

function AuthLoadingScreen() {
  return (
    <main className="auth-loading">
      <LoaderCircle size={25} className="auth-spinner" />
      <span>Getting your Morrow ready…</span>
    </main>
  );
}

function PasswordRecoveryScreen({ password, setPassword, busy, message, setMessage, onSubmit }) {
  return (
    <main className="recovery-page">
      <a className="login-mobile-logo" href="#" aria-label="Morrow home">morrow<span>.</span></a>
      <div className="recovery-card">
        <span className="login-overline">ONE LAST STEP</span>
        <h1>Choose a new password.</h1>
        <p>Use at least six characters to keep your account secure.</p>
        <form className="login-form" onSubmit={onSubmit}>
          <label htmlFor="recovery-password">New password</label>
          <input
            id="recovery-password"
            type="password"
            autoComplete="new-password"
            minLength={6}
            value={password}
            onChange={(event) => { setPassword(event.target.value); setMessage(""); }}
            placeholder="At least 6 characters"
            required
          />
          {message && <p className="login-message" role="alert">{message}</p>}
          <button className="login-submit" type="submit" disabled={busy}>
            {busy ? "Updating…" : "Update password"} {!busy && <ArrowRight size={17} />}
          </button>
        </form>
      </div>
    </main>
  );
}

function LoginScreen({
  mode,
  setMode,
  email,
  setEmail,
  password,
  setPassword,
  showPassword,
  setShowPassword,
  busy,
  message,
  setMessage,
  onSubmit,
  onPasswordReset,
}) {
  const isSignup = mode === "signup";

  return (
    <main className="login-page">
      <section className="login-visual">
        <img
          src="https://images.unsplash.com/photo-1539109136881-3be0616acf4b?auto=format&fit=crop&w=1500&q=85"
          alt="Model in a modern seasonal outfit"
        />
        <div className="login-visual-shade" />
        <a className="login-logo" href="#" aria-label="Morrow home">morrow<span>.</span></a>
        <div className="login-editorial">
          <span className="login-edition">A NEW SEASON, YOURS</span>
          <h1>Find your<br />kind of <em>style.</em></h1>
          <p>Everyday pieces. Personal style.<br />A little more you, every day.</p>
        </div>
        <div className="login-visual-foot"><span>THE EVERYDAY EDIT</span><span>01 — 04</span></div>
      </section>

      <section className="login-form-side">
        <a className="login-mobile-logo" href="#" aria-label="Morrow home">morrow<span>.</span></a>
        <div className="login-form-wrap">
          <span className="login-overline">{isSignup ? "YOUR STYLE, YOUR SPACE" : "WELCOME TO MORROW"}</span>
          <h2>{isSignup ? "Create account" : "Sign in"}</h2>
          <p className="login-subtitle">
            {isSignup ? "Join us and save the pieces that feel like you." : "Good to see you again. Let’s get you dressed."}
          </p>

          <form className="login-form" onSubmit={onSubmit}>
            <label htmlFor="login-email">Email address</label>
            <input
              id="login-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(event) => { setEmail(event.target.value); setMessage(""); }}
              placeholder="you@example.com"
              required
            />
            <div className="password-label-row">
              <label htmlFor="login-password">Password</label>
              {!isSignup && (
                <button className="forgot-link" type="button" onClick={onPasswordReset} disabled={busy}>
                  Forgot password?
                </button>
              )}
            </div>
            <div className="password-input-wrap">
              <input
                id="login-password"
                type={showPassword ? "text" : "password"}
                autoComplete={isSignup ? "new-password" : "current-password"}
                value={password}
                onChange={(event) => { setPassword(event.target.value); setMessage(""); }}
                placeholder="At least 6 characters"
                minLength={6}
                required
              />
              <button
                className="password-visibility"
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </div>

            {message && <p className="login-message" role="alert">{message}</p>}
            {!supabaseConfigured && (
              <p className="login-config-hint">
                Add your Supabase URL and anon key to <code>frontend/.env.local</code> to enable secure sign-in.
              </p>
            )}

            <button className="login-submit" type="submit" disabled={busy || !supabaseConfigured}>
              {busy ? <><LoaderCircle className="auth-spinner" size={17} /> Please wait…</> : isSignup ? "Create account" : "Sign in"}
              {!busy && <ArrowRight size={17} />}
            </button>
          </form>

          <p className="login-switch">
            {isSignup ? "Already have an account?" : "New to Morrow?"}
            <button
              type="button"
              onClick={() => { setMode(isSignup ? "signin" : "signup"); setMessage(""); }}
            >
              {isSignup ? "Sign in" : "Create account"}
            </button>
          </p>
          <div className="login-divider"><span>STYLE THAT FEELS LIKE YOU</span></div>
          <p className="login-terms">By continuing, you agree to our Terms of Service and Privacy Policy.</p>
        </div>
        <span className="login-copyright">© MORROW STUDIO 2026</span>
      </section>
    </main>
  );
}

function ProductCard({ product, index, liked, onLike, onAdd }) {
  const [added, setAdded] = useState(false);
  function handleAdd() {
    onAdd();
    setAdded(true);
    window.setTimeout(() => setAdded(false), 1200);
  }

  return (
    <article className="fashion-card" style={{ animationDelay: `${index * 60}ms` }}>
      <div className="fashion-card-image">
        <img src={product.image_url} alt={product.name} loading="lazy" />
        {product.is_featured && <span className="fashion-tag">JUST IN</span>}
        <button className={liked ? "like-button is-liked" : "like-button"} onClick={onLike} aria-label={liked ? `Remove ${product.name} from saved styles` : `Save ${product.name}`}>
          <Heart size={18} fill={liked ? "currentColor" : "none"} />
        </button>
        <Button className="fashion-add" onClick={handleAdd} disabled={product.stock < 1}>
          <Button.Icon>{product.stock < 1 ? null : added ? <Check size={15} /> : <Plus size={15} />}</Button.Icon>
          <Button.Label>{product.stock < 1 ? "Sold out" : added ? "Added to bag" : "Add to bag"}</Button.Label>
        </Button>
      </div>
      <div className="fashion-card-info">
        <div><span className="fashion-category">{product.category}</span><h3>{product.name}</h3></div>
        <strong>{formatPrice(product.price)}</strong>
      </div>
      <p className="fashion-description">{product.description}</p>
      <div className="swatch-row" aria-hidden="true"><i /><i /><i /><span>+2</span></div>
    </article>
  );
}

function Modal({ children, onClose }) {
  return (
    <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="modal-card" role="dialog" aria-modal="true">
        <button className="icon-button modal-close" onClick={onClose} aria-label="Close"><X /></button>
        {children}
      </section>
    </div>
  );
}

function readApiError(reason) {
  if (typeof reason === "object" && reason !== null && "data" in reason) {
    const data = reason.data;
    if (typeof data === "object" && data !== null && "error" in data && typeof data.error === "string") {
      return data.error;
    }
  }
  return "We couldn’t place that order. Please try again.";
}

export default App;
