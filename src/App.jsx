import './App.css';
import {useEffect, useState} from 'react';
import axios from 'axios';

function App() {
  const [cartId, setCartId] = useState(null);
  const [error, setError] = useState(null);
  const [addToCart, setAddToCart] = useState(null);
  const [cookies, setCookies] = useState([]);
  const [products, setProducts] = useState([]);
  const [cart, setCart] = useState(() => {
    // Load initial cart from localStorage or empty array
    const savedCart = localStorage.getItem('cart');
    return savedCart ? JSON.parse(savedCart) : [];
  });

  useEffect(() => {
    const cookies = document.cookie.split('; ').map(cookie => {
      const [name, value] = cookie.split('=');
      return {name, value};
    });
    console.log(cookies);
    if (!hasRequiredCookies(cookies)) {
      startBrowser();
    }
  }, []);

  const hasRequiredCookies = (cookieList) => {
    return cookieList.some(c => c.name === 'ai_session') &&
        cookieList.some(c => c.name === 'ai_user') &&
        cookieList.some(c => c.name === '_msdyn365___cart_');
  };

  const backendUrl = 'https://local.www.adventure-works.com:3001';
  // 1. Start the browser (once)
  const startBrowser = async () => {
    try {
      const res = await axios.get(`${backendUrl}/start-browser`, {withCredentials: true});
      console.log('cookies', res.data);
      setCookies(res.data);
    } catch (err) {
      setError('Failed to launch browser');
    }
  };

  // Helper to build cookie header string
  const buildCookieHeader = () => {
    const appsessionid = (() => {
      const cookie = cookies.find(c => c.name === "ai_session");
      if (!cookie) return null;
      return cookie.value.split('|')[0];
    })();

    const usersessionid = (() => {
      const cookie = cookies.find(c => c.name === "ai_user");
      if (!cookie) return null;
      return cookie.value.split('|')[0];
    })();

    return {
      accept: 'application/json',
      'accept-language': 'en-au',
      appsessionid: appsessionid,
      'content-type': 'application/json',
      'from-keystone': 'true',
      'odata-maxversion': '4.0',
      'odata-version': '4.0',
      oun: '067',
      prefer: 'return=representation',
      priority: 'u=1, i',
      usersessionid: usersessionid,
    };
  }; // updates when cookies changes


  // 3. Create cart and add to cart with cookies from puppeteer session
  const transferCart = async () => {
    try {
      window.location.href = `https://www.adventure-works.com/cart/`;
    } catch (err) {
      console.error(err);
      setError(err.message || 'Error creating or adding to cart');
    }
  };

  const fetchProducts = async () => {
    try {
      const payload = {
        "channelId": 5637144607, "productIds": [
          68719518377,
          68719519524,
          68719522294,
          68719519519,
        ], "inventLocationId": null, "catalogId": 0
      };
      const apiUrl = 'Commerce/Products/GetByIds?$top=100&api-version=7.3';
      const res = await axios.post(apiUrl, payload, {
        headers: {
          ...buildCookieHeader(),
        },
      });
      setProducts(res.data.value);
      console.log(res.data.value);
    } catch (err) {
      console.error(err);
      setError(err.message || 'Error fetching products');
    }
  }
  const handleAddToCart = async (product) => {
    try {
      // Build cart line based on product data (adjust fields as needed)
      const cartLine = {
        CatalogId: 0,  // or your logic here
        Description: product.Description || product.Name || '',
        EntryMethodTypeValue: 3,
        ItemId: product.ItemId || product.ItemId.toString(),
        ProductId: product.RecordId,
        Quantity: 1,
        TrackingId: '',
        UnitOfMeasureSymbol: 'ea',
        IsGiftCardLine: false,
        IsPriceKeyedIn: false,
        Price: product.Price || 0,
      };

      const savedCookies = document.cookie.split('; ').map(cookie => {
        const [name, value] = cookie.split('=');
        return {name, value};
      });

      const cartCookie = savedCookies.find(c => c.name === '_msdyn365___cart_');
      let cartId;
      if (cartCookie && cartCookie.value) {
        if(cartCookie.value.startsWith('p:')){
          cartId = cartCookie.value.split('p:')[1];
        }else{
          cartId = cartCookie.value.split('p%3A')[1];
        }
        console.log('Reusing cartId from cookie:', cartId);
      }

      if (!cartId) {
        // If no cart cookie, create a new cart
        const apiUrl = '/Commerce/Carts?api-version=7.3';

        const res = await axios.post(apiUrl, {}, {
          headers: {
            'Content-Type': 'application/json',
            oun: '067',
            ...buildCookieHeader(),
          },
        });
        cartId = res.data.Id;
        console.log('Created new cartId:', cartId);
      }

      setCartId(cartId);

      // Get cart details to fetch Version
      const getCartUrl = `/Commerce/Carts('${cartId}')?api-version=7.3`;
      const getCartResponse = await axios.get(getCartUrl, {
        headers: {
          'Content-Type': 'application/json',
          oun: '067',
          ...buildCookieHeader(),
        },
      });

      // setCart(getCartResponse.data.CartLines);
      const payload = {
        "cartLines": [cartLine],
        "cartVersion": getCartResponse.data.Version,
      };
      // Add to cart
      const addToCartApiUrl = `/Commerce/Carts('${cartId}')/AddCartLines?api-version=7.3`;
      const addToCartResponse = await axios.post(addToCartApiUrl, payload, {
        headers: {
          'Content-Type': 'application/json',
          oun: '067',
          ...buildCookieHeader(),
        },
      });
      setCart(addToCartResponse.data.CartLines);
      setAddToCart('added to cart successful');
      alert(`${product.Name} added to cart.`);
    } catch (err) {
      console.error(err);
      setError(err.message || 'Error creating or adding to cart');
    }
  };

  return (
      <div className="App">
        <div className="container">
          <div className="left-side">
            <h2>Products</h2>
            {products.length > 0 ? (
                <div className="products-grid">
                  {products.map((product) => (
                      <div key={product.RecordId} className="product-card">
                        <img
                            src={`https://images-us-prod.cms.commerce.dynamics.com/cms/api/stpmsksxpr/imageFileData/search?fileName=/${product.PrimaryImageUrl}&w=186&h=219&q=80&m=6&f=jpg&cropfocalregion=true`}
                            alt={product.Name}
                        />
                        <p><strong>{product.Name}</strong></p>
                        <p>Price: {product.Price}</p>
                        <button onClick={() => handleAddToCart(product)}>Add to Cart</button>
                      </div>
                  ))}
                </div>
            ) : (
                <p>No products loaded</p>
            )}
          </div>
          <div className="right-side">
            <button onClick={fetchProducts}>Fetch Products</button>
            <button>Cart Items: {cart.length}</button>
            <button onClick={transferCart}>Transfer Cart</button>

            {cartId && <p><strong>Cart ID:</strong> {cartId}</p>}
            {addToCart && <p style={{color: 'green'}}>{addToCart}</p>}
            {error && <p style={{color: 'red'}}>Error: {error}</p>}
          </div>
        </div>
      </div>
  );
};

export default App;
