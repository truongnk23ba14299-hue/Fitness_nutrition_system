import React, { createContext, useContext, useState, useEffect } from 'react';
import { useAuth } from './AuthContext';

const CartContext = createContext(null);

export const CartProvider = ({ children }) => {
  const { user, isAuthenticated } = useAuth();

  // Tạo khóa lưu trữ riêng biệt theo ID/Email của từng tài khoản
  const getCartKey = (u) => {
    if (!u || (!u.id && !u.email)) return null;
    return `fitlife_cart_${u.id || u.email}`;
  };

  const [items, setItems] = useState(() => {
    try {
      // Dọn sạch key cũ dùng chung để tránh rác từ các phiên trước
      localStorage.removeItem('fitlife_cart');
      const savedUser = sessionStorage.getItem('user') || localStorage.getItem('user');
      const parsedUser = savedUser ? JSON.parse(savedUser) : null;
      const key = getCartKey(parsedUser);
      if (!key) return [];
      const saved = localStorage.getItem(key);
      return saved ? JSON.parse(saved) : [];
    } catch (e) {
      return [];
    }
  });

  // Đồng bộ giỏ hàng mỗi khi trạng thái đăng nhập hoặc tài khoản thay đổi
  useEffect(() => {
    try {
      localStorage.removeItem('fitlife_cart');
    } catch (e) {}

    if (!isAuthenticated || !user) {
      // Khi là khách hoặc đăng xuất: Giỏ hàng trên giao diện được dọn sạch về rỗng
      setItems([]);
      return;
    }

    const key = getCartKey(user);
    if (!key) {
      setItems([]);
      return;
    }

    try {
      const saved = localStorage.getItem(key);
      setItems(saved ? JSON.parse(saved) : []);
    } catch (e) {
      setItems([]);
    }
  }, [user?.id, user?.email, isAuthenticated]);

  // Tự động lưu giỏ hàng vào đúng khóa của tài khoản hiện tại khi có thay đổi
  useEffect(() => {
    if (!isAuthenticated || !user) return;
    const key = getCartKey(user);
    if (!key) return;
    try {
      localStorage.setItem(key, JSON.stringify(items));
    } catch (e) {}
  }, [items, user?.id, user?.email, isAuthenticated]);

  const addItem = (product, quantity = 1) => {
    // Không cho phép thêm sản phẩm nếu chưa đăng nhập
    if (!isAuthenticated) return false;

    setItems((prev) => {
      const existing = prev.find((item) => item.id === product.id);
      if (existing) {
        return prev.map((item) =>
          item.id === product.id
            ? { ...item, quantity: item.quantity + quantity }
            : item
        );
      }
      return [
        ...prev,
        {
          id: product.id,
          name: product.name,
          price: Number(product.price),
          imageUrl: product.imageUrl,
          brand: product.brand,
          category: product.category,
          quantity: quantity,
        },
      ];
    });
    return true;
  };

  const removeItem = (productId) => {
    setItems((prev) => prev.filter((item) => item.id !== productId));
  };

  const updateQuantity = (productId, quantity) => {
    if (quantity <= 0) {
      removeItem(productId);
      return;
    }
    setItems((prev) =>
      prev.map((item) =>
        item.id === productId ? { ...item, quantity } : item
      )
    );
  };

  const clearCart = () => {
    setItems([]);
    if (user) {
      const key = getCartKey(user);
      if (key) {
        try {
          localStorage.removeItem(key);
        } catch (e) {}
      }
    }
  };

  const totalItems = items.reduce((sum, item) => sum + item.quantity, 0);
  const totalAmount = items.reduce(
    (sum, item) => sum + item.price * item.quantity,
    0
  );

  return (
    <CartContext.Provider
      value={{
        items,
        addItem,
        removeItem,
        updateQuantity,
        clearCart,
        totalItems,
        totalAmount,
      }}
    >
      {children}
    </CartContext.Provider>
  );
};

export const useCart = () => {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return context;
};
