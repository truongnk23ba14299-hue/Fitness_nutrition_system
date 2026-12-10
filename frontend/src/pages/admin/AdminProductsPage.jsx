import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Package,
  Plus,
  Eye,
  Trash2,
  Search,
  ArrowUp,
  Sparkles,
  Pencil,
  Save,
  X,
} from 'lucide-react';
import { productService } from '../../services/productService';
import { getApiErrorMessage } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { useConfirm } from '../../context/ConfirmContext';
import Card from '../../components/common/Card';
import Button from '../../components/common/Button';
import Input from '../../components/common/Input';
import Modal from '../../components/common/Modal';
import Spinner from '../../components/common/Spinner';
import EmptyState from '../../components/common/EmptyState';
import ImageUpload from '../../components/common/ImageUpload';

const EMPTY_FORM = {
  name: '',
  category: 'Thực phẩm bổ sung',
  brand: '',
  price: 500000,
  stockQuantity: 20,
  weightKg: 1.0,
  description: '',
  imageUrl: '',
};

const toFormData = (p = {}) => ({
  name: p.name || '',
  category: p.category || 'Thực phẩm bổ sung',
  brand: p.brand || '',
  price: Number(p.price) || 0,
  stockQuantity: p.stockQuantity ?? 0,
  weightKg: p.weightKg ?? 1.0,
  description: p.description || '',
  imageUrl: p.imageUrl || '',
});

const IconActionButton = ({
  icon: Icon,
  label,
  variant = 'neutral',
  disabled = false,
  tooltipBottom = false,
  onClick,
}) => {
  const styles = {
    neutral: 'border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-100 hover:text-zinc-900',
    primary: 'border-brand-300 bg-brand-50 text-brand-700 hover:bg-brand-100',
    danger: 'border-rose-200 bg-rose-50 text-rose-600 hover:bg-rose-100 hover:text-rose-700',
  };

  return (
    <div className="relative inline-flex group">
      <button
        type="button"
        onClick={onClick}
        disabled={disabled}
        aria-label={label}
        title={label}
        className={`w-8 h-8 rounded-lg border inline-flex items-center justify-center transition-colors ${
          disabled ? 'opacity-50 cursor-not-allowed ' : 'cursor-pointer '
        }${styles[variant] || styles.neutral}`}
      >
        <Icon className="w-4 h-4" />
      </button>
      <span
        role="tooltip"
        className={`pointer-events-none absolute right-0 z-30 whitespace-nowrap rounded-md bg-zinc-900 px-2 py-1 text-[11px] font-semibold text-white shadow-md opacity-0 transition-opacity duration-150 group-hover:opacity-100 ${
          tooltipBottom ? 'top-full mt-1.5' : 'bottom-full mb-1.5'
        }`}
      >
        {label}
      </span>
    </div>
  );
};

export const AdminProductsPage = () => {
  const { showToast } = useToast();
  const confirm = useConfirm();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [stockModalItem, setStockModalItem] = useState(null);
  const [additionalStock, setAdditionalStock] = useState('10');
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [isEditing, setIsEditing] = useState(false);
  const [formData, setFormData] = useState(EMPTY_FORM);

  const loadProducts = useCallback(async () => {
    setLoading(true);
    try {
      const data = await productService.getAdminProducts();
      setProducts(Array.isArray(data) ? data : []);
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Couldn’t load products.'), 'error');
      setProducts([]);
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  const filteredProducts = useMemo(() => {
    const kw = searchQuery.trim().toLowerCase();
    if (!kw) return products;
    return products.filter(
      (p) =>
        (p.name && p.name.toLowerCase().includes(kw)) ||
        (p.brand && p.brand.toLowerCase().includes(kw))
    );
  }, [products, searchQuery]);

  const handleOpenAdd = () => {
    setSelectedProduct(null);
    setFormData(EMPTY_FORM);
    setIsEditing(true);
    setModalOpen(true);
  };

  const handleOpenDetails = (p) => {
    setSelectedProduct(p);
    setFormData(toFormData(p));
    setIsEditing(false);
    setModalOpen(true);
  };

  const handleCloseModal = () => {
    setModalOpen(false);
    setIsEditing(false);
  };

  const handleSubmit = async (e) => {
    e?.preventDefault();
    if (!formData.name.trim()) {
      showToast('Enter a product name.', 'warning');
      return;
    }
    if (formData.imageUrl && formData.imageUrl.length > 500) {
      showToast('The backend limits imageUrl to 500 characters — paste a short image URL instead of a large Base64 file.', 'warning');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        ...formData,
        name: formData.name.trim(),
        category: formData.category.trim(),
        brand: formData.brand.trim(),
        price: Number(formData.price),
        stockQuantity: Number(formData.stockQuantity),
        weightKg: formData.weightKg ? Number(formData.weightKg) : null,
      };
      if (selectedProduct) {
        const updated = await productService.adminUpdateProduct(selectedProduct.id, payload);
        setSelectedProduct(updated || { ...selectedProduct, ...payload });
        setIsEditing(false);
        showToast('Product updated.', 'success');
      } else {
        await productService.adminCreateProduct(payload);
        setModalOpen(false);
        setIsEditing(false);
        showToast('Product added to inventory.', 'success');
      }
      await loadProducts();
    } catch (err) {
      showToast(getApiErrorMessage(err, 'The product action failed.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (product) => {
    const ok = await confirm({
      title: 'Delete product',
      message: `Are you sure you want to delete "${product.name}"?`,
      confirmLabel: 'Delete',
      danger: true,
    });
    if (!ok) return;

    setBusyId(product.id);
    try {
      await productService.adminDeleteProduct(product.id);
      if (selectedProduct && selectedProduct.id === product.id) {
        setModalOpen(false);
        setSelectedProduct(null);
        setIsEditing(false);
      }
      setProducts((prev) => prev.filter((item) => item.id !== product.id));
      showToast('Product removed from inventory.', 'info');
      await loadProducts();
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Couldn’t delete the product.'), 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleAddStock = async (e) => {
    e.preventDefault();
    if (!stockModalItem) return;
    try {
      await productService.adminUpdateStock(stockModalItem.id, Number(additionalStock));
      showToast(`Added ${additionalStock} units to stock.`, 'success');
      setStockModalItem(null);
      await loadProducts();
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Couldn’t restock.'), 'error');
    }
  };

  const formatPrice = (val) =>
    new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'VND' }).format(val || 0);

  if (loading && products.length === 0) return <Spinner size="lg" className="my-12" />;

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Hero Banner */}
      <div className="mb-1">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="space-y-3">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-zinc-50 border border-zinc-200 text-zinc-600 text-xs sm:text-xs font-bold uppercase tracking-wider">
              <Sparkles className="w-3.5 h-3.5 text-zinc-600 shrink-0" />
              <span>Supplements & sports nutrition stock</span>
            </div>
            <h2 className="text-xl sm:text-4xl font-semibold tracking-tight leading-tight text-zinc-900">
              Manage <span className="text-brand-700">Products & stock</span>
            </h2>
            <p className="text-zinc-600 text-xs sm:text-sm max-w-xl leading-relaxed">
              Update prices, stock levels and product details, synced directly to PostgreSQL.
            </p>
          </div>

          <div className="shrink-0 w-full sm:w-auto">
            <button
              type="button"
              onClick={handleOpenAdd}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 px-6 py-3.5 rounded-2xl bg-ink text-white font-semibold text-sm shadow-[0_0_25px_rgba(217,70,239,0.4)] border border-zinc-200 transition-transform active:scale-95 cursor-pointer"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" />
              <span>Add product</span>
            </button>
          </div>
        </div>
      </div>

      {/* Search */}
      <div className="max-w-md relative">
        <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search by product name or brand..."
          className="w-full bg-white text-xs text-zinc-800 pl-10 pr-4 py-2.5 rounded-xl border border-zinc-200 outline-none focus:border-zinc-500"
        />
      </div>

      {filteredProducts.length === 0 ? (
        <Card className="p-8 border-zinc-200/80">
          <EmptyState
            icon={Package}
            title="No matching products"
            description="Try another search term or add a new product."
          />
        </Card>
      ) : (
        <>
          {/* Mobile Card List (< md) */}
          <div className="grid grid-cols-1 gap-3.5 md:hidden">
            {filteredProducts.map((p) => (
              <Card key={p.id} className="p-4 space-y-3 border-zinc-200/90">
                <div className="flex items-start gap-3">
                  <div className="w-14 h-14 rounded-xl bg-zinc-100 border border-zinc-200 overflow-hidden shrink-0 flex items-center justify-center">
                    {p.imageUrl ? (
                      <img src={p.imageUrl} alt={p.name} className="w-full h-full object-cover" />
                    ) : (
                      <Package className="w-6 h-6 text-zinc-400" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <span className="text-xs font-extrabold text-zinc-500 uppercase">
                      {p.brand || 'FitLife'} {p.category ? `· ${p.category}` : ''}
                    </span>
                    <h4 className="font-bold text-zinc-900 text-sm line-clamp-2 leading-snug">{p.name}</h4>
                    <div className="flex items-center justify-between gap-2 mt-1">
                      <span className="text-sm font-extrabold text-zinc-900">{formatPrice(p.price)}</span>
                      <span
                        className={`font-bold px-2 py-0.5 rounded-full text-xs ${
                          (p.stockQuantity || 0) > 10 ? 'bg-green-50 text-green-700' : 'bg-rose-50 text-rose-700'
                        }`}
                      >
                        Kho: {p.stockQuantity || 0}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-1.5 pt-2 border-t border-zinc-100">
                  <IconActionButton
                    icon={ArrowUp}
                    label="Restock"
                    variant="primary"
                    onClick={() => {
                      setStockModalItem(p);
                      setAdditionalStock('10');
                    }}
                  />
                  <IconActionButton
                    icon={Eye}
                    label="View details"
                    onClick={() => handleOpenDetails(p)}
                  />
                  <IconActionButton
                    icon={Trash2}
                    label="Delete product"
                    variant="danger"
                    disabled={busyId === p.id}
                    onClick={() => handleDelete(p)}
                  />
                </div>
              </Card>
            ))}
          </div>

          {/* Desktop Table (>= md) */}
          <Card className="hidden md:block p-6 border-zinc-200/80">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-zinc-100 text-zinc-500 uppercase font-semibold">
                    <th className="pb-3">Products</th>
                    <th className="pb-3">Brand</th>
                    <th className="pb-3">Weight</th>
                    <th className="pb-3">Price</th>
                    <th className="pb-3">Stock</th>
                    <th className="pb-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 text-zinc-700 font-medium">
                  {filteredProducts.map((p, idx) => (
                    <tr key={p.id} className="hover:bg-zinc-50/50">
                      <td className="py-3.5 flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-zinc-50 border border-zinc-100 overflow-hidden shrink-0 flex items-center justify-center">
                          {p.imageUrl ? (
                            <img src={p.imageUrl} alt={p.name} className="w-full h-full object-contain" />
                          ) : (
                            <Package className="w-5 h-5 text-zinc-400" />
                          )}
                        </div>
                        <div>
                          <span className="font-bold text-zinc-900 block">{p.name}</span>
                          <span className="text-xs text-zinc-500 max-w-[220px] truncate block">{p.description}</span>
                        </div>
                      </td>
                      <td className="py-3.5 font-bold text-zinc-600">{p.brand || '—'}</td>
                      <td className="py-3.5 text-zinc-600">{p.weightKg ? `${p.weightKg} kg` : '—'}</td>
                      <td className="py-3.5 font-extrabold text-zinc-900">{formatPrice(p.price)}</td>
                      <td className="py-3.5">
                        <span
                          className={`font-bold px-2.5 py-0.5 rounded-full text-xs ${
                            (p.stockQuantity || 0) > 10 ? 'bg-green-50 text-green-700' : 'bg-rose-50 text-rose-700'
                          }`}
                        >
                          {p.stockQuantity || 0} products
                        </span>
                      </td>
                      <td className="py-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <IconActionButton
                            icon={ArrowUp}
                            label="Restock"
                            variant="primary"
                            tooltipBottom={idx === 0}
                            onClick={() => {
                              setStockModalItem(p);
                              setAdditionalStock('10');
                            }}
                          />
                          <IconActionButton
                            icon={Eye}
                            label="View details"
                            tooltipBottom={idx === 0}
                            onClick={() => handleOpenDetails(p)}
                          />
                          <IconActionButton
                            icon={Trash2}
                            label="Delete product"
                            variant="danger"
                            disabled={busyId === p.id}
                            tooltipBottom={idx === 0}
                            onClick={() => handleDelete(p)}
                          />
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}

      {/* Modal View Details / Add / Edit Product */}
      {modalOpen && (
        <Modal
          isOpen={modalOpen}
          onClose={handleCloseModal}
          title={
            !selectedProduct
              ? 'Add product'
              : isEditing
              ? `Edit product · #${selectedProduct.id}`
              : `Product details · #${selectedProduct.id}`
          }
          maxWidth="max-w-lg"
          footer={
            isEditing ? (
              <>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={saving}
                  onClick={() => (selectedProduct ? setIsEditing(false) : handleCloseModal())}
                >
                  <X className="w-3.5 h-3.5" /> Cancel
                </Button>
                <Button variant="primary" size="sm" isLoading={saving} onClick={handleSubmit}>
                  <Save className="w-3.5 h-3.5" /> Save product
                </Button>
              </>
            ) : (
              selectedProduct && (
                <>
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => {
                      setFormData(toFormData(selectedProduct));
                      setIsEditing(true);
                    }}
                  >
                    <Pencil className="w-3.5 h-3.5" /> Edit product
                  </Button>
                  <Button
                    variant="danger"
                    size="sm"
                    disabled={busyId === selectedProduct.id}
                    onClick={() => handleDelete(selectedProduct)}
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Delete
                  </Button>
                  <Button variant="secondary" size="sm" onClick={handleCloseModal}>
                    Close
                  </Button>
                </>
              )
            )
          }
        >
          {isEditing ? (
            <form onSubmit={handleSubmit} className="space-y-4">
              <Input
                label="Product name *"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                required
              />
              <div className="grid grid-cols-2 gap-3">
                <Input
                  label="Category *"
                  value={formData.category}
                  onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                  required
                />
                <Input
                  label="Brand *"
                  value={formData.brand}
                  onChange={(e) => setFormData({ ...formData, brand: e.target.value })}
                  required
                />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <Input
                  label="Price (VND) *"
                  type="number"
                  min="0"
                  value={formData.price}
                  onChange={(e) => setFormData({ ...formData, price: Number(e.target.value) })}
                  required
                />
                <Input
                  label="Stock quantity *"
                  type="number"
                  min="0"
                  value={formData.stockQuantity}
                  onChange={(e) => setFormData({ ...formData, stockQuantity: Number(e.target.value) })}
                  required
                />
                <Input
                  label="Weight (kg)"
                  type="number"
                  step="0.01"
                  min="0.01"
                  value={formData.weightKg}
                  onChange={(e) => setFormData({ ...formData, weightKg: Number(e.target.value) })}
                />
              </div>
              <ImageUpload
                label="Product image (URL <= 500 characters)"
                value={formData.imageUrl}
                onChange={(newUrl) => setFormData({ ...formData, imageUrl: newUrl })}
                helperText="Prefer pasting an image URL to fit the ProductRequest limit (<= 500 characters)"
                aspectRatio="aspect-square"
              />
              <div>
                <label className="block text-xs font-semibold text-zinc-700 uppercase tracking-wider mb-1.5">
                  Description & benefits
                </label>
                <textarea
                  rows={3}
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  className="w-full bg-white text-zinc-800 text-xs rounded-xl border border-zinc-200 p-3 outline-none focus:border-brand-500"
                />
              </div>
            </form>
          ) : (
            selectedProduct && (
              <div className="space-y-3.5 text-xs">
                {selectedProduct.imageUrl && (
                  <img
                    src={selectedProduct.imageUrl}
                    alt={selectedProduct.name}
                    className="w-full h-44 object-contain rounded-xl border border-zinc-200 bg-zinc-50 p-2"
                  />
                )}
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-[11px] font-bold uppercase text-zinc-500">
                      {selectedProduct.brand || 'FitLife'} {selectedProduct.category ? `· ${selectedProduct.category}` : ''}
                    </span>
                    <h4 className="text-base font-bold text-zinc-900 mt-0.5">{selectedProduct.name}</h4>
                    <p className="text-zinc-700 font-semibold mt-0.5">{formatPrice(selectedProduct.price)}</p>
                  </div>
                  <span
                    className={`font-bold px-2.5 py-0.5 rounded-full text-xs shrink-0 ${
                      (selectedProduct.stockQuantity || 0) > 10
                        ? 'bg-green-50 text-green-700'
                        : 'bg-rose-50 text-rose-700'
                    }`}
                  >
                    Kho: {selectedProduct.stockQuantity || 0}
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-zinc-50 border border-zinc-200/80 space-y-1.5">
                  <p><strong>Weight:</strong> {selectedProduct.weightKg ? `${selectedProduct.weightKg} kg` : '—'}</p>
                  <p><strong>Description:</strong> {selectedProduct.description || '—'}</p>
                </div>
              </div>
            )
          )}
        </Modal>
      )}

      {/* Modal Quick Add Stock */}
      {stockModalItem && (
        <Modal
          isOpen={!!stockModalItem}
          onClose={() => setStockModalItem(null)}
          title={`Restock: ${stockModalItem.name}`}
          maxWidth="max-w-md"
        >
          <form onSubmit={handleAddStock} className="space-y-4">
            <div className="p-3 bg-zinc-50 rounded-xl border border-zinc-100 text-xs">
              <span className="text-zinc-500">Current stock:</span>{' '}
              <strong className="text-zinc-900">{stockModalItem.stockQuantity || 0} products</strong>
            </div>

            <Input
              label="Quantity to add *"
              type="number"
              min="1"
              value={additionalStock}
              onChange={(e) => setAdditionalStock(e.target.value)}
              required
            />

            <Button type="submit" variant="primary" className="w-full">
              Confirm restock
            </Button>
          </form>
        </Modal>
      )}
    </div>
  );
};

export default AdminProductsPage;