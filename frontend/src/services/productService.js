import api from './api';
import { optimizeImageUrl } from '../utils/imageUtils';

const mapProduct = (p, width = 640, quality = 75) => ({
  ...p,
  price: Number(p.price ?? 0),
  imageUrl: p.imageUrl ? optimizeImageUrl(p.imageUrl, width, quality) : '',
  category: p.category || 'THỰC PHẨM BỔ SUNG',
  inStock: p.inStock !== undefined ? p.inStock : p.stockQuantity !== undefined ? p.stockQuantity > 0 : true,
});

export const productService = {
  getAllProducts: async () => {
    const response = await api.get('/api/products');
    const list = Array.isArray(response.data) ? response.data : [];
    return list.map((p) => mapProduct(p, 640, 75));
  },

  getProductById: async (id) => {
    const response = await api.get(`/api/product/${id}`);
    return mapProduct(response.data, 800, 80);
  },

  getAdminProducts: async () => {
    const response = await api.get('/api/admin/products', { skipCache: true });
    return Array.isArray(response.data) ? response.data : [];
  },

  adminCreateProduct: async (productData) => {
    const response = await api.post('/api/admin/products', productData);
    return response.data;
  },

  adminUpdateProduct: async (id, productData) => {
    const response = await api.put(`/api/admin/products/${id}`, productData);
    return response.data;
  },

  adminDeleteProduct: async (id) => {
    const response = await api.delete(`/api/admin/products/${id}`);
    return response.data;
  },

  adminUpdateStock: async (id, additionalStock) => {
    const response = await api.put(`/api/admin/products/${id}/stock`, { additionalStock });
    return response.data;
  },

    adminUpdateProductStatus: async (id, status) => {
    const response = await api.put(`/api/admin/products/${id}/status`, { status });
    return response.data;
  },
};

export default productService;
