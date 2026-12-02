import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { api } from '../services/api';
import { formatCurrency, formatQuantity } from '../utils/format';
import { useAuth } from '../contexts/AuthContext';
import {
  Flower2,
  Plus,
  Search,
  Filter,
  Layers,
  Sparkles,
  Edit3,
  Trash2,
  Check,
  AlertCircle,
  AlertTriangle,
  X,
  FileSpreadsheet,
  TrendingUp,
  TrendingDown,
  Package,
} from 'lucide-react';
import { ConfirmModal } from '../components/common/ConfirmModal';

interface ProductCategory {
  id: string;
  code: string;
  name: string;
  _count?: { products: number };
}

interface MaterialOption {
  id: string;
  sku: string;
  name: string;
  unit: string;
  defaultPrice: number;
  inventory?: { avgCost: number; quantity: number };
}

interface BomItemDraft {
  itemType: 'MATERIAL' | 'SUB_PRODUCT';
  materialId?: string;
  subProductId?: string;
  quantity: number;
  lossRate: number;
}

interface ProductItem {
  id: string;
  sku: string;
  name: string;
  imageUrl: string | null;
  type: 'FINISHED' | 'INTERMEDIATE';
  sellingPrice: number;
  description: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  category: { id: string; code: string; name: string };
  inventory: {
    actualQuantity: number;
    reservedQuantity: number;
    availableQuantity: number;
    avgCost?: number;
  };
  activeRecipe?: {
    id: string;
    version: number;
    name: string;
    expectedCost: number;
    itemsCount: number;
    grossMarginPercent: number;
  } | null;
}

export function ProductsPage() {
  const { user } = useAuth();
  const isAdmin = user?.roleId === 'ADMIN';
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  // Filters state
  const [selectedType, setSelectedType] = useState<'ALL' | 'FINISHED' | 'INTERMEDIATE'>('ALL');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Modals state
  const [isProductModalOpen, setIsProductModalOpen] = useState(false);
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<ProductItem | null>(null);
  const [confirmDeleteProduct, setConfirmDeleteProduct] = useState<ProductItem | null>(null);
  const [confirmDeleteCategory, setConfirmDeleteCategory] = useState<ProductCategory | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  // Product Form state
  const [productForm, setProductForm] = useState({
    categoryId: '',
    sku: '',
    name: '',
    imageUrl: '',
    type: 'FINISHED' as 'FINISHED' | 'INTERMEDIATE',
    sellingPrice: 0,
    description: '',
    isActive: true,
  });

  // Inline BOM state when creating a new product
  const [bomItems, setBomItems] = useState<BomItemDraft[]>([]);

  // Category Form state
  const [newCatName, setNewCatName] = useState('');
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [editingCatName, setEditingCatName] = useState('');

  // ==========================================
  // DATA FETCHING
  // ==========================================

  const { data: categories = [], isLoading: isLoadingCategories } = useQuery<ProductCategory[]>({
    queryKey: ['product-categories'],
    queryFn: async () => {
      const res = await api.get('/product-categories');
      return res.data.data;
    },
  });

  const { data: products = [], isLoading: isLoadingProducts } = useQuery<ProductItem[]>({
    queryKey: ['products', selectedCategory, selectedType, searchQuery],
    queryFn: async () => {
      const params: any = {};
      if (selectedCategory !== 'ALL') params.categoryId = selectedCategory;
      if (selectedType !== 'ALL') params.type = selectedType;
      if (searchQuery.trim()) params.search = searchQuery.trim();
      const res = await api.get('/products', { params });
      return res.data.data;
    },
  });

  const { data: materials = [] } = useQuery<MaterialOption[]>({
    queryKey: ['materials'],
    queryFn: async () => {
      const res = await api.get('/materials');
      return res.data.data;
    },
    enabled: isAdmin,
  });

  // ==========================================
  // MUTATIONS
  // ==========================================

  const createProductMutation = useMutation({
    mutationFn: async (payload: any) => {
      return api.post('/products', payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['products'] });
      queryClient.invalidateQueries({ queryKey: ['recipes'] });
      setIsProductModalOpen(false);
      resetProductForm();
    },
    onError: (err: any) => {
      setFormError(err.response?.data?.message || err.message || 'Lỗi khi tạo sản phẩm');
    },
  });

  const updateProductMutation = useMutation({
    mutationFn: async ({ id, payload }: { id: string; payload: any }) => {
      return api.patch(`/products/${id}`, payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['products'] });
      queryClient.invalidateQueries({ queryKey: ['recipes'] });
      setIsProductModalOpen(false);
      resetProductForm();
    },
    onError: (err: any) => {
      setFormError(err.response?.data?.message || err.message || 'Lỗi khi cập nhật sản phẩm');
    },
  });

  const deleteProductMutation = useMutation({
    mutationFn: async (id: string) => {
      return api.delete(`/products/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['products'] });
      setConfirmDeleteProduct(null);
      setDeleteError(null);
    },
    onError: (err: any) => {
      setDeleteError(err.response?.data?.message || err.message || 'Không thể xóa sản phẩm');
    },
  });

  const createCategoryMutation = useMutation({
    mutationFn: async (payload: { code?: string; name: string }) => {
      return api.post('/product-categories', payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['product-categories'] });
      setNewCatName('');
    },
    onError: (err: any) => {
      alert(err.response?.data?.message || err.message || 'Lỗi khi tạo danh mục');
    },
  });

  const updateCategoryMutation = useMutation({
    mutationFn: async ({ id, name }: { id: string; name: string }) => {
      return api.patch(`/product-categories/${id}`, { name });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['product-categories'] });
      queryClient.invalidateQueries({ queryKey: ['products'] });
      setEditingCatId(null);
      setEditingCatName('');
    },
    onError: (err: any) => {
      alert(err.response?.data?.message || err.message || 'Không thể cập nhật danh mục');
    },
  });

  const deleteCategoryMutation = useMutation({
    mutationFn: async (id: string) => {
      return api.delete(`/product-categories/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['product-categories'] });
      setConfirmDeleteCategory(null);
      setDeleteError(null);
    },
    onError: (err: any) => {
      setDeleteError(err.response?.data?.message || err.message || 'Không thể xóa danh mục');
    },
  });

  // Helpers
  const resetProductForm = () => {
    setProductForm({
      categoryId: categories[0]?.id || '',
      sku: '',
      name: '',
      imageUrl: '',
      type: 'FINISHED',
      sellingPrice: 0,
      description: '',
      isActive: true,
    });
    setBomItems(
      materials.length > 0
        ? [{ itemType: 'MATERIAL', materialId: materials[0].id, quantity: 1, lossRate: 0 }]
        : []
    );
    setEditingProduct(null);
    setFormError(null);
  };

  const handleOpenCreateModal = () => {
    resetProductForm();
    if (categories.length > 0) {
      setProductForm((prev) => ({ ...prev, categoryId: categories[0].id }));
    }
    setIsProductModalOpen(true);
  };

  const handleOpenEditModal = (p: ProductItem) => {
    setEditingProduct(p);
    setProductForm({
      categoryId: p.category.id,
      sku: p.sku,
      name: p.name,
      imageUrl: p.imageUrl || '',
      type: p.type,
      sellingPrice: p.sellingPrice,
      description: p.description || '',
      isActive: p.isActive,
    });
    setFormError(null);
    setIsProductModalOpen(true);
  };

  const handleAddBomRow = (itemType: 'MATERIAL' | 'SUB_PRODUCT') => {
    if (itemType === 'MATERIAL') {
      setBomItems((prev) => [
        ...prev,
        { itemType: 'MATERIAL', materialId: materials[0]?.id || '', quantity: 1, lossRate: 0 },
      ]);
    } else {
      const subProd = products.find((p) => p.type === 'INTERMEDIATE');
      setBomItems((prev) => [
        ...prev,
        { itemType: 'SUB_PRODUCT', subProductId: subProd?.id || '', quantity: 1, lossRate: 0 },
      ]);
    }
  };

  const handleRemoveBomRow = (index: number) => {
    setBomItems((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleBomFieldChange = (index: number, field: keyof BomItemDraft, value: any) => {
    setBomItems((prev) => {
      const copy = [...prev];
      copy[index] = { ...copy[index], [field]: value };
      return copy;
    });
  };

  const getBomItemUnitCost = (it: BomItemDraft): number => {
    if (it.itemType === 'MATERIAL' && it.materialId) {
      const mat = materials.find((m) => m.id === it.materialId);
      if (!mat) return 0;
      const avg = mat.inventory?.avgCost || 0;
      return avg > 0 ? avg : mat.defaultPrice || 0;
    }
    if (it.itemType === 'SUB_PRODUCT' && it.subProductId) {
      const sub = products.find((p) => p.id === it.subProductId);
      if (!sub) return 0;
      if (sub.activeRecipe && sub.activeRecipe.expectedCost > 0) return sub.activeRecipe.expectedCost;
      if (sub.inventory?.avgCost && sub.inventory.avgCost > 0) return sub.inventory.avgCost;
      return sub.sellingPrice || 0;
    }
    return 0;
  };

  const estimatedNewProductCost = bomItems.reduce((sum, it) => {
    const qty = Math.max(0, Number(it.quantity) || 0);
    const loss = Math.max(0, Number(it.lossRate) || 0);
    const effectiveQty = qty * (1 + loss / 100);
    return sum + effectiveQty * getBomItemUnitCost(it);
  }, 0);

  const handleSubmitProduct = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!productForm.name.trim()) {
      setFormError('Vui lòng nhập tên sản phẩm');
      return;
    }

    const payload: any = {
      ...productForm,
      name: productForm.name.trim(),
      sku: productForm.sku.trim() || undefined,
      description: productForm.description.trim() || undefined,
      imageUrl: productForm.imageUrl.trim() || undefined,
      categoryId: productForm.categoryId || undefined,
    };

    if (editingProduct) {
      updateProductMutation.mutate({ id: editingProduct.id, payload });
    } else {
      const validBomItems = bomItems.filter((it) =>
        it.itemType === 'MATERIAL'
          ? !!it.materialId && Number(it.quantity) > 0
          : !!it.subProductId && Number(it.quantity) > 0
      );

      if (validBomItems.length === 0) {
        setFormError(
          'Vui lòng nhập ít nhất 1 thành phần vào Công thức định mức (BOM) để xác định giá vốn sản phẩm trước khi tạo mới.'
        );
        return;
      }

      payload.requireBom = true;
      payload.recipeItems = validBomItems.map((it) => ({
        itemType: it.itemType,
        materialId: it.itemType === 'MATERIAL' ? it.materialId : undefined,
        subProductId: it.itemType === 'SUB_PRODUCT' ? it.subProductId : undefined,
        quantity: Number(it.quantity),
        lossRate: Number(it.lossRate || 0),
      }));

      createProductMutation.mutate(payload);
    }
  };

  // Metrics
  const totalProductsCount = products.length;
  const finishedCount = products.filter((p) => p.type === 'FINISHED').length;
  const intermediateCount = products.filter((p) => p.type === 'INTERMEDIATE').length;
  const missingRecipeCount = products.filter((p) => !p.activeRecipe).length;
  const lossProductsCount = products.filter(
    (p) => p.activeRecipe && p.sellingPrice < p.activeRecipe.expectedCost
  ).length;

  return (
    <div className="space-y-6">
      {/* 1. Header & Page Title */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-6 rounded-3xl border border-sage-200 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-sage-100 flex items-center justify-center text-sage-700">
            <Flower2 className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-2xl font-serif font-bold text-forest-900">
              Quản lý Sản phẩm & Bán thành phẩm
            </h1>
            <p className="text-sm text-forest-600">
              Danh mục hoa kẽm nhung, cành hoa lẻ, giá bán và cấu trúc công thức sản xuất
            </p>
          </div>
        </div>

        {isAdmin && (
          <div className="flex items-center gap-2">
            <button
              onClick={() => setIsCategoryModalOpen(true)}
              className="px-4 py-2.5 rounded-xl border border-sage-300 text-forest-700 bg-white hover:bg-cream-100 font-medium text-sm flex items-center gap-2 transition"
            >
              <Layers className="w-4 h-4 text-sage-600" />
              Danh mục SP
            </button>
            <button
              onClick={handleOpenCreateModal}
              className="px-4 py-2.5 rounded-xl bg-sage-600 hover:bg-sage-700 text-white font-medium text-sm flex items-center gap-2 shadow-sm transition"
            >
              <Plus className="w-4 h-4" />
              Thêm sản phẩm mới
            </button>
          </div>
        )}
      </div>

      {/* 2. Stats Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-sage-200 shadow-sm">
          <div className="flex items-center justify-between text-forest-500 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Tổng mặt hàng</span>
            <Package className="w-5 h-5 text-sage-600" />
          </div>
          <div className="text-2xl font-bold text-forest-900">{totalProductsCount}</div>
          <div className="text-xs text-forest-500 mt-1">Sản phẩm trong cơ sở dữ liệu</div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-sage-200 shadow-sm">
          <div className="flex items-center justify-between text-forest-500 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Thành phẩm bán</span>
            <Flower2 className="w-5 h-5 text-emerald-600" />
          </div>
          <div className="text-2xl font-bold text-emerald-700">{finishedCount}</div>
          <div className="text-xs text-forest-500 mt-1">Bó hoa, giỏ hoa, hộp quà</div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-sage-200 shadow-sm">
          <div className="flex items-center justify-between text-forest-500 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Bán thành phẩm</span>
            <Sparkles className="w-5 h-5 text-amber-600" />
          </div>
          <div className="text-2xl font-bold text-amber-700">{intermediateCount}</div>
          <div className="text-xs text-forest-500 mt-1">Cành hoa lẻ, phụ kiện uốn sẵn</div>
        </div>

        <div
          className={`p-5 rounded-2xl border shadow-sm ${
            lossProductsCount > 0 || missingRecipeCount > 0
              ? 'bg-rose-50/70 border-rose-300'
              : 'bg-white border-sage-200'
          }`}
        >
          <div className="flex items-center justify-between text-forest-500 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Cảnh báo giá & BOM</span>
            <AlertTriangle className="w-5 h-5 text-rose-500" />
          </div>
          <div className="text-2xl font-bold text-rose-600">
            {lossProductsCount > 0 ? `${lossProductsCount} lỗ vốn` : `${missingRecipeCount} thiếu BOM`}
          </div>
          <div className="text-xs text-rose-700/80 mt-1">
            {lossProductsCount > 0
              ? `Giá bán < Giá vốn (${missingRecipeCount} chưa có BOM)`
              : 'Sản phẩm cần cấu hình định mức BOM'}
          </div>
        </div>
      </div>

      {/* 3. Filter Bar & Search */}
      <div className="bg-white p-4 rounded-2xl border border-sage-200 shadow-sm flex flex-col md:flex-row items-center justify-between gap-4">
        {/* Type Tabs */}
        <div className="flex bg-cream-100 p-1 rounded-xl w-full md:w-auto">
          <button
            onClick={() => setSelectedType('ALL')}
            className={`px-4 py-1.5 rounded-lg text-sm font-medium transition ${
              selectedType === 'ALL'
                ? 'bg-white text-forest-900 shadow-sm'
                : 'text-forest-600 hover:text-forest-900'
            }`}
          >
            Tất cả ({totalProductsCount})
          </button>
          <button
            onClick={() => setSelectedType('FINISHED')}
            className={`px-4 py-1.5 rounded-lg text-sm font-medium transition ${
              selectedType === 'FINISHED'
                ? 'bg-white text-forest-900 shadow-sm'
                : 'text-forest-600 hover:text-forest-900'
            }`}
          >
            Thành phẩm ({finishedCount})
          </button>
          <button
            onClick={() => setSelectedType('INTERMEDIATE')}
            className={`px-4 py-1.5 rounded-lg text-sm font-medium transition ${
              selectedType === 'INTERMEDIATE'
                ? 'bg-white text-forest-900 shadow-sm'
                : 'text-forest-600 hover:text-forest-900'
            }`}
          >
            Bán thành phẩm ({intermediateCount})
          </button>
        </div>

        {/* Category & Search Input */}
        <div className="flex flex-col sm:flex-row items-center gap-3 w-full md:w-auto">
          <div className="relative w-full sm:w-48">
            <Filter className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-forest-400" />
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="w-full pl-9 pr-8 py-2 bg-cream-50 border border-sage-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-sage-500 appearance-none text-forest-800"
            >
              <option value="ALL">Tất cả danh mục</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-forest-400" />
            <input
              type="text"
              placeholder="Tìm theo tên hoặc SKU..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-4 py-2 bg-cream-50 border border-sage-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-sage-500 text-forest-800 placeholder-forest-400"
            />
          </div>
        </div>
      </div>

      {/* 4. Products Table */}
      <div className="bg-white rounded-3xl border border-sage-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-cream-100 text-forest-700 font-semibold border-b border-sage-200">
              <tr>
                <th className="py-3.5 px-4">Sản phẩm</th>
                <th className="py-3.5 px-4">Danh mục</th>
                <th className="py-3.5 px-4">Loại SP</th>
                <th className="py-3.5 px-4 text-right">Giá bán niêm yết</th>
                <th className="py-3.5 px-4 text-center">Tồn kho</th>
                {isAdmin && <th className="py-3.5 px-4 text-right">Giá vốn ước tính (BOM)</th>}
                {isAdmin && <th className="py-3.5 px-4 text-right">Lãi gộp dự tính</th>}
                <th className="py-3.5 px-4 text-center">Trạng thái</th>
                <th className="py-3.5 px-4 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-sage-100 text-forest-800">
              {isLoadingProducts || isLoadingCategories ? (
                <tr>
                  <td colSpan={isAdmin ? 9 : 7} className="py-12 text-center text-forest-400">
                    Đang tải danh sách sản phẩm...
                  </td>
                </tr>
              ) : products.length === 0 ? (
                <tr>
                  <td colSpan={isAdmin ? 9 : 7} className="py-12 text-center text-forest-400">
                    Chưa có sản phẩm nào phù hợp với bộ lọc.
                  </td>
                </tr>
              ) : (
                products.map((p) => {
                  const isSellingBelowCost =
                    !!p.activeRecipe && p.sellingPrice < p.activeRecipe.expectedCost;
                  return (
                    <tr
                      key={p.id}
                      className={`transition ${
                        isSellingBelowCost
                          ? 'bg-rose-50/70 hover:bg-rose-100/60'
                          : 'hover:bg-cream-50/70'
                      }`}
                    >
                      {/* Product Name & SKU */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-xl bg-sage-100 flex items-center justify-center text-sage-600 font-bold overflow-hidden flex-shrink-0">
                            {p.imageUrl ? (
                              <img src={p.imageUrl} alt={p.name} className="w-full h-full object-cover" />
                            ) : (
                              <Flower2 className="w-5 h-5 text-sage-600" />
                            )}
                          </div>
                          <div>
                            <div className="font-semibold text-forest-900 leading-tight">{p.name}</div>
                            <div className="text-xs text-forest-400 font-mono mt-0.5">{p.sku}</div>
                          </div>
                        </div>
                      </td>

                      {/* Category */}
                      <td className="py-3.5 px-4">
                        <span className="inline-block px-2.5 py-1 bg-sage-100 text-sage-800 rounded-lg text-xs font-medium">
                          {p.category.name}
                        </span>
                      </td>

                      {/* Type Badge */}
                      <td className="py-3.5 px-4">
                        {p.type === 'FINISHED' ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-100 text-emerald-800">
                            <Flower2 className="w-3 h-3" /> Thành phẩm
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-amber-100 text-amber-800">
                            <Sparkles className="w-3 h-3" /> Bán thành phẩm
                          </span>
                        )}
                      </td>

                      {/* Selling Price */}
                      <td className="py-3.5 px-4 text-right">
                        <div
                          className={`font-semibold ${
                            isSellingBelowCost ? 'text-rose-600' : 'text-forest-900'
                          }`}
                        >
                          {formatCurrency(p.sellingPrice)}
                        </div>
                        {isSellingBelowCost && (
                          <span className="inline-flex items-center gap-1 mt-0.5 px-1.5 py-0.5 rounded bg-rose-100 text-rose-700 text-[10px] font-bold border border-rose-300">
                            <AlertTriangle className="w-3 h-3" /> Giá bán &lt; Giá vốn
                          </span>
                        )}
                      </td>

                      {/* Inventory Count */}
                      <td className="py-3.5 px-4 text-center">
                        <div className="inline-flex flex-col items-center">
                          <span
                            className={`font-semibold ${
                              p.inventory.availableQuantity > 0 ? 'text-forest-900' : 'text-rose-600'
                            }`}
                          >
                            {formatQuantity(p.inventory.availableQuantity)}
                          </span>
                          {p.inventory.reservedQuantity > 0 && (
                            <span className="text-[10px] text-amber-700">
                              (Giữ: {p.inventory.reservedQuantity})
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Expected Cost (Admin) */}
                      {isAdmin && (
                        <td className="py-3.5 px-4 text-right">
                          {p.activeRecipe ? (
                            <div>
                              <div className="font-semibold text-forest-800">
                                {formatCurrency(p.activeRecipe.expectedCost)}
                              </div>
                              <div className="text-[10px] text-forest-400">
                                {p.activeRecipe.name} (v{p.activeRecipe.version})
                              </div>
                            </div>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 text-xs font-semibold">
                              <AlertCircle className="w-3 h-3" /> Chưa có BOM
                            </span>
                          )}
                        </td>
                      )}

                      {/* Gross Margin % (Admin) */}
                      {isAdmin && (
                        <td className="py-3.5 px-4 text-right">
                          {p.activeRecipe && p.activeRecipe.expectedCost > 0 ? (
                            isSellingBelowCost ? (
                              <div className="inline-flex flex-col items-end">
                                <span className="inline-flex items-center gap-1 text-rose-600 font-bold">
                                  <TrendingDown className="w-3.5 h-3.5" />
                                  {p.activeRecipe.grossMarginPercent}%
                                </span>
                                <span className="text-[10px] text-rose-600 font-semibold">
                                  Lỗ {formatCurrency(p.activeRecipe.expectedCost - p.sellingPrice)}
                                </span>
                              </div>
                            ) : (
                              <div className="inline-flex items-center gap-1 text-emerald-700 font-bold">
                                <TrendingUp className="w-3.5 h-3.5" />
                                {p.activeRecipe.grossMarginPercent}%
                              </div>
                            )
                          ) : (
                            <span className="text-xs text-forest-400">-</span>
                          )}
                        </td>
                      )}

                      {/* Active Status */}
                      <td className="py-3.5 px-4 text-center">
                        {p.isActive ? (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
                            Đang bán
                          </span>
                        ) : (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-500 border border-gray-200">
                            Ngừng bán
                          </span>
                        )}
                      </td>

                      {/* Actions */}
                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {isAdmin && (
                            <button
                              onClick={() => navigate(`/recipes?productId=${p.id}`)}
                              title="Xem/Lập công thức BOM"
                              className="p-1.5 rounded-lg text-sage-600 hover:bg-sage-100 transition"
                            >
                              <FileSpreadsheet className="w-4 h-4" />
                            </button>
                          )}
                          {isAdmin && (
                            <button
                              onClick={() => handleOpenEditModal(p)}
                              title="Chỉnh sửa sản phẩm"
                              className="p-1.5 rounded-lg text-forest-600 hover:bg-cream-200 transition"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                          )}
                          {isAdmin && (
                            <button
                              onClick={() => {
                                setDeleteError(null);
                                setConfirmDeleteProduct(p);
                              }}
                              title="Xóa sản phẩm"
                              className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 transition"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ========================================== */}
      {/* 5. MODAL THÊM / SỬA SẢN PHẨM               */}
      {/* ========================================== */}
      {isProductModalOpen && (
        <div className="fixed inset-0 bg-forest-950/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-sage-200 shadow-xl w-full max-w-2xl max-h-[92vh] overflow-y-auto">
            <div className="p-6 border-b border-sage-200 flex items-center justify-between sticky top-0 bg-white z-10">
              <div className="flex items-center gap-2">
                <Flower2 className="w-5 h-5 text-sage-600" />
                <h3 className="font-serif font-bold text-lg text-forest-900">
                  {editingProduct ? 'Chỉnh sửa Sản phẩm' : 'Thêm Sản phẩm Mới'}
                </h3>
              </div>
              <button
                onClick={() => setIsProductModalOpen(false)}
                className="p-2 text-forest-400 hover:text-forest-700 rounded-xl hover:bg-cream-100 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitProduct} className="p-6 space-y-4">
              {formError && (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 text-sm flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 flex-shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              {/* Category & Type */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-forest-700 mb-1">
                    Danh mục sản phẩm
                  </label>
                  <select
                    value={productForm.categoryId}
                    onChange={(e) => setProductForm({ ...productForm, categoryId: e.target.value })}
                    className="w-full px-3 py-2 bg-cream-50 border border-sage-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-sage-500 text-forest-800"
                  >
                    <option value="">
                      {categories.length > 0 ? '-- Chọn danh mục (hoặc để mặc định) --' : '-- Mặc định (Hoa thành phẩm) --'}
                    </option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-forest-700 mb-1">
                    Loại sản phẩm <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={productForm.type}
                    onChange={(e) =>
                      setProductForm({
                        ...productForm,
                        type: e.target.value as 'FINISHED' | 'INTERMEDIATE',
                      })
                    }
                    className="w-full px-3 py-2 bg-cream-50 border border-sage-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-sage-500 text-forest-800"
                  >
                    <option value="FINISHED">Thành phẩm hoàn chỉnh (Bó/Giỏ hoa)</option>
                    <option value="INTERMEDIATE">Bán thành phẩm (Cành hoa rời, Lá uốn sẵn)</option>
                  </select>
                </div>
              </div>

              {/* Product Name */}
              <div>
                <label className="block text-xs font-semibold text-forest-700 mb-1">
                  Tên sản phẩm <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  placeholder="VD: Bó hoa Tulip 5 bông kem đỏ"
                  value={productForm.name}
                  onChange={(e) => setProductForm({ ...productForm, name: e.target.value })}
                  className="w-full px-3 py-2 bg-cream-50 border border-sage-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-sage-500 text-forest-800 font-medium"
                  required
                />
              </div>

              {/* Optional SKU if editing */}
              {editingProduct && (
                <div>
                  <label className="block text-xs font-semibold text-forest-700 mb-1">
                    Mã sản phẩm (SKU)
                  </label>
                  <input
                    type="text"
                    value={productForm.sku}
                    onChange={(e) =>
                      setProductForm({ ...productForm, sku: e.target.value.toUpperCase() })
                    }
                    className="w-full px-3 py-2 bg-cream-50 border border-sage-300 rounded-xl text-sm font-mono text-forest-600"
                  />
                </div>
              )}

              {/* Selling Price & Image URL */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-forest-700 mb-1">
                    Giá bán niêm yết (VNĐ) <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="1000"
                    value={productForm.sellingPrice}
                    onChange={(e) =>
                      setProductForm({ ...productForm, sellingPrice: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 bg-cream-50 border border-sage-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-sage-500 text-forest-800 font-semibold"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-forest-700 mb-1">
                    Link ảnh sản phẩm (tùy chọn)
                  </label>
                  <input
                    type="text"
                    placeholder="https://..."
                    value={productForm.imageUrl}
                    onChange={(e) => setProductForm({ ...productForm, imageUrl: e.target.value })}
                    className="w-full px-3 py-2 bg-cream-50 border border-sage-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-sage-500 text-forest-800"
                  />
                </div>
              </div>

              {/* Công thức định mức BOM (BẮT BUỘC khi thêm sản phẩm mới) */}
              {!editingProduct ? (
                <div className="p-4 bg-cream-50 rounded-2xl border border-sage-200 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-bold uppercase text-forest-800 flex items-center gap-1.5">
                        <FileSpreadsheet className="w-4 h-4 text-sage-600" />
                        <span>
                          Công thức định mức BOM (Bắt buộc) <span className="text-rose-500">*</span>
                        </span>
                      </div>
                      <p className="text-[11px] text-forest-500">
                        Nhập nguyên liệu / bán thành phẩm cấu thành để hệ thống tính ngay giá vốn & đối chiếu giá bán.
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleAddBomRow('MATERIAL')}
                        disabled={materials.length === 0}
                        className="px-2.5 py-1 bg-sage-100 hover:bg-sage-200 text-sage-800 rounded-lg text-xs font-semibold flex items-center gap-1 transition disabled:opacity-40"
                      >
                        <Plus className="w-3.5 h-3.5" /> Nguyên liệu
                      </button>
                      <button
                        type="button"
                        onClick={() => handleAddBomRow('SUB_PRODUCT')}
                        disabled={products.filter((p) => p.type === 'INTERMEDIATE').length === 0}
                        className="px-2.5 py-1 bg-amber-100 hover:bg-amber-200 text-amber-800 rounded-lg text-xs font-semibold flex items-center gap-1 transition disabled:opacity-40"
                      >
                        <Plus className="w-3.5 h-3.5" /> Bán TP
                      </button>
                    </div>
                  </div>

                  {materials.length === 0 && products.filter((p) => p.type === 'INTERMEDIATE').length === 0 ? (
                    <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700 flex items-center justify-between gap-2">
                      <span>
                        ⚠️ Hệ thống chưa có Nguyên vật liệu nào! Vui lòng thêm nguyên liệu trước để lập công thức BOM cho sản phẩm mới.
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setIsProductModalOpen(false);
                          navigate('/materials');
                        }}
                        className="px-3 py-1 bg-rose-600 text-white rounded-lg font-semibold whitespace-nowrap"
                      >
                        Đi thêm NVL
                      </button>
                    </div>
                  ) : bomItems.length === 0 ? (
                    <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-800">
                      Chưa có thành phần nào trong công thức BOM. Bấm <strong>+ Nguyên liệu</strong> ở trên để thêm.
                    </div>
                  ) : (
                    <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                      {bomItems.map((it, idx) => (
                        <div
                          key={idx}
                          className="p-2.5 bg-white rounded-xl border border-sage-200 flex flex-col sm:flex-row items-center gap-2 text-xs"
                        >
                          <div className="flex-1 w-full sm:w-auto">
                            {it.itemType === 'MATERIAL' ? (
                              <select
                                value={it.materialId || ''}
                                onChange={(e) => handleBomFieldChange(idx, 'materialId', e.target.value)}
                                className="w-full px-2.5 py-1.5 bg-cream-50 border border-sage-200 rounded-lg text-xs"
                                required
                              >
                                <option value="" disabled>
                                  -- Chọn nguyên vật liệu --
                                </option>
                                {materials.map((m) => {
                                  const unitCost =
                                    m.inventory?.avgCost && m.inventory.avgCost > 0
                                      ? m.inventory.avgCost
                                      : m.defaultPrice;
                                  return (
                                    <option key={m.id} value={m.id}>
                                      {m.name} ({m.unit}) - Vốn: {formatCurrency(unitCost)}
                                    </option>
                                  );
                                })}
                              </select>
                            ) : (
                              <select
                                value={it.subProductId || ''}
                                onChange={(e) => handleBomFieldChange(idx, 'subProductId', e.target.value)}
                                className="w-full px-2.5 py-1.5 bg-cream-50 border border-sage-200 rounded-lg text-xs"
                                required
                              >
                                <option value="" disabled>
                                  -- Chọn bán thành phẩm --
                                </option>
                                {products
                                  .filter((p) => p.type === 'INTERMEDIATE')
                                  .map((p) => (
                                    <option key={p.id} value={p.id}>
                                      {p.name} - Vốn: {formatCurrency(p.activeRecipe?.expectedCost || p.sellingPrice)}
                                    </option>
                                  ))}
                              </select>
                            )}
                          </div>

                          <div className="w-20">
                            <label className="text-[10px] text-forest-500 block">Số lượng</label>
                            <input
                              type="number"
                              min="0.0001"
                              step="any"
                              value={it.quantity}
                              onChange={(e) =>
                                handleBomFieldChange(idx, 'quantity', parseFloat(e.target.value) || 0)
                              }
                              className="w-full px-2 py-1 bg-cream-50 border border-sage-200 rounded-lg text-right font-semibold"
                              required
                            />
                          </div>

                          <div className="w-16">
                            <label className="text-[10px] text-forest-500 block">Hao hụt %</label>
                            <input
                              type="number"
                              min="0"
                              max="100"
                              step="1"
                              value={it.lossRate}
                              onChange={(e) =>
                                handleBomFieldChange(idx, 'lossRate', parseFloat(e.target.value) || 0)
                              }
                              className="w-full px-2 py-1 bg-cream-50 border border-sage-200 rounded-lg text-right"
                            />
                          </div>

                          <button
                            type="button"
                            onClick={() => handleRemoveBomRow(idx)}
                            className="p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg transition"
                            title="Xóa dòng"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Dự toán giá vốn & Cảnh báo đỏ khi Giá bán < Giá vốn */}
                  {bomItems.length > 0 && (
                    <div
                      className={`p-3 rounded-xl border text-xs space-y-1.5 ${
                        estimatedNewProductCost > 0 && productForm.sellingPrice < estimatedNewProductCost
                          ? 'bg-rose-50 border-2 border-rose-500 text-rose-900'
                          : 'bg-emerald-50/70 border-emerald-200 text-forest-800'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span>
                          Giá vốn BOM ước tính: <strong>{formatCurrency(estimatedNewProductCost)}</strong>
                        </span>
                        <span>
                          Giá bán niêm yết: <strong>{formatCurrency(productForm.sellingPrice)}</strong>
                        </span>
                      </div>
                      {estimatedNewProductCost > 0 && productForm.sellingPrice < estimatedNewProductCost ? (
                        <div className="font-bold text-rose-700 flex items-center gap-1.5 pt-1 border-t border-rose-200">
                          <AlertTriangle className="w-4 h-4 text-rose-600 flex-shrink-0" />
                          <span>
                            CẢNH BÁO ĐỎ: Giá bán niêm yết đang NHỎ HƠN giá vốn (Lỗ{' '}
                            {formatCurrency(estimatedNewProductCost - productForm.sellingPrice)}/sản phẩm)!
                          </span>
                        </div>
                      ) : (
                        <div className="text-emerald-700 font-semibold">
                          ✅ Lãi gộp dự kiến: {formatCurrency(productForm.sellingPrice - estimatedNewProductCost)}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ) : (
                /* Khi chỉnh sửa sản phẩm: Hiển thị giá vốn BOM hiện có và cảnh báo đỏ nếu giá bán < giá vốn */
                <div
                  className={`p-3.5 rounded-2xl border text-xs ${
                    editingProduct.activeRecipe
                      ? productForm.sellingPrice < editingProduct.activeRecipe.expectedCost
                        ? 'bg-rose-50 border-2 border-rose-500 text-rose-900'
                        : 'bg-sage-50 border-sage-200 text-forest-800'
                      : 'bg-rose-50 border-rose-300 text-rose-800'
                  }`}
                >
                  {editingProduct.activeRecipe ? (
                    <div className="space-y-1">
                      <div className="flex items-center justify-between">
                        <span>
                          Giá vốn BOM chuẩn ({editingProduct.activeRecipe.name}):{' '}
                          <strong>{formatCurrency(editingProduct.activeRecipe.expectedCost)}</strong>
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setIsProductModalOpen(false);
                            navigate(`/recipes?productId=${editingProduct.id}`);
                          }}
                          className="underline font-semibold text-sage-700"
                        >
                          Sửa công thức BOM
                        </button>
                      </div>
                      {productForm.sellingPrice < editingProduct.activeRecipe.expectedCost && (
                        <div className="font-bold text-rose-700 flex items-center gap-1.5 pt-1">
                          <AlertTriangle className="w-4 h-4 text-rose-600 flex-shrink-0" />
                          <span>
                            CẢNH BÁO ĐỎ: Giá bán niêm yết ({formatCurrency(productForm.sellingPrice)}) đang THẤP HƠN giá vốn BOM (Lỗ{' '}
                            {formatCurrency(editingProduct.activeRecipe.expectedCost - productForm.sellingPrice)})!
                          </span>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold">
                        ⚠️ Sản phẩm này chưa có công thức BOM nên chưa xác định được giá vốn!
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setIsProductModalOpen(false);
                          navigate(`/recipes?productId=${editingProduct.id}`);
                        }}
                        className="px-2.5 py-1 bg-rose-600 text-white rounded-lg font-semibold whitespace-nowrap"
                      >
                        Lập BOM ngay
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* Description */}
              <div>
                <label className="block text-xs font-semibold text-forest-700 mb-1">
                  Mô tả sản phẩm / Thành phần hoa
                </label>
                <textarea
                  rows={2}
                  placeholder="Ghi chú về kiểu dáng, số cành hoa, loại giấy gói..."
                  value={productForm.description}
                  onChange={(e) => setProductForm({ ...productForm, description: e.target.value })}
                  className="w-full px-3 py-2 bg-cream-50 border border-sage-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-sage-500 text-forest-800"
                />
              </div>

              {/* Active Toggle */}
              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="isActiveToggle"
                  checked={productForm.isActive}
                  onChange={(e) => setProductForm({ ...productForm, isActive: e.target.checked })}
                  className="w-4 h-4 text-sage-600 rounded focus:ring-sage-500"
                />
                <label htmlFor="isActiveToggle" className="text-sm text-forest-800 cursor-pointer">
                  Kích hoạt kinh doanh (Hiển thị cho nhân viên bán hàng)
                </label>
              </div>

              {/* Buttons */}
              <div className="flex items-center justify-end gap-3 pt-4 border-t border-sage-200">
                <button
                  type="button"
                  onClick={() => setIsProductModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-sage-300 text-forest-700 hover:bg-cream-100 font-medium text-sm transition"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={createProductMutation.isPending || updateProductMutation.isPending}
                  className="px-5 py-2 rounded-xl bg-sage-600 hover:bg-sage-700 text-white font-medium text-sm transition shadow-sm disabled:opacity-50"
                >
                  {createProductMutation.isPending || updateProductMutation.isPending
                    ? 'Đang lưu...'
                    : editingProduct
                    ? 'Lưu thay đổi'
                    : 'Tạo sản phẩm'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================== */}
      {/* 6. MODAL QUẢN LÝ DANH MỤC SẢN PHẨM        */}
      {/* ========================================== */}
      {isCategoryModalOpen && (
        <div className="fixed inset-0 bg-forest-950/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-sage-200 shadow-xl w-full max-w-lg">
            <div className="p-6 border-b border-sage-200 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Layers className="w-5 h-5 text-sage-600" />
                <h3 className="font-serif font-bold text-lg text-forest-900">
                  Quản lý Danh mục Sản phẩm
                </h3>
              </div>
              <button
                onClick={() => setIsCategoryModalOpen(false)}
                className="p-2 text-forest-400 hover:text-forest-700 rounded-xl hover:bg-cream-100 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              {/* Add category form */}
              <div className="p-4 bg-cream-50 rounded-2xl border border-sage-200 space-y-3">
                <div className="text-xs font-semibold uppercase text-forest-700">
                  Thêm danh mục mới
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="Nhập tên danh mục (VD: Giỏ hoa, Hoa cưới, Bó hoa...)"
                    value={newCatName}
                    onChange={(e) => setNewCatName(e.target.value)}
                    className="flex-1 px-3 py-2 bg-white border border-sage-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-sage-500"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!newCatName.trim()) {
                        alert('Vui lòng nhập tên danh mục');
                        return;
                      }
                      createCategoryMutation.mutate({ name: newCatName.trim() });
                    }}
                    disabled={createCategoryMutation.isPending}
                    className="px-4 py-2 bg-sage-600 hover:bg-sage-700 text-white rounded-xl text-sm font-medium transition shadow-sm whitespace-nowrap"
                  >
                    {createCategoryMutation.isPending ? 'Đang thêm...' : '+ Thêm danh mục'}
                  </button>
                </div>
              </div>

              {/* Category list */}
              <div className="divide-y divide-sage-100 max-h-60 overflow-y-auto">
                {categories.map((c) => (
                  <div key={c.id} className="py-2.5 flex items-center justify-between gap-2 text-sm">
                    {editingCatId === c.id ? (
                      <div className="flex-1 flex items-center gap-2">
                        <input
                          type="text"
                          value={editingCatName}
                          onChange={(e) => setEditingCatName(e.target.value)}
                          className="flex-1 px-2.5 py-1.5 bg-white border border-sage-400 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-sage-500"
                          autoFocus
                        />
                        <button
                          type="button"
                          onClick={() => {
                            if (!editingCatName.trim()) {
                              alert('Tên danh mục không được để trống');
                              return;
                            }
                            updateCategoryMutation.mutate({ id: c.id, name: editingCatName.trim() });
                          }}
                          disabled={updateCategoryMutation.isPending}
                          className="p-1.5 text-emerald-600 hover:bg-emerald-50 rounded-lg transition"
                          title="Lưu"
                        >
                          <Check className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingCatId(null);
                            setEditingCatName('');
                          }}
                          className="p-1.5 text-forest-500 hover:bg-cream-200 rounded-lg transition"
                          title="Hủy"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    ) : (
                      <>
                        <div>
                          <div className="font-semibold text-forest-900">{c.name}</div>
                          <div className="text-xs text-forest-400 font-mono">
                            {c._count?.products || 0} sản phẩm
                          </div>
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingCatId(c.id);
                              setEditingCatName(c.name);
                            }}
                            className="p-1.5 text-forest-600 hover:bg-cream-200 rounded-lg transition"
                            title="Sửa tên danh mục"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setDeleteError(null);
                              setConfirmDeleteCategory(c);
                            }}
                            className="p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg transition"
                            title="Xóa danh mục"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      <ConfirmModal
        isOpen={!!confirmDeleteProduct}
        title="Xác nhận xóa sản phẩm"
        message={
          confirmDeleteProduct
            ? `Bạn có chắc chắn muốn xóa sản phẩm "${confirmDeleteProduct.name}" (${confirmDeleteProduct.sku})?`
            : ''
        }
        isLoading={deleteProductMutation.isPending}
        errorMessage={deleteError}
        onConfirm={() => {
          if (confirmDeleteProduct) {
            deleteProductMutation.mutate(confirmDeleteProduct.id);
          }
        }}
        onCancel={() => {
          setConfirmDeleteProduct(null);
          setDeleteError(null);
        }}
      />

      <ConfirmModal
        isOpen={!!confirmDeleteCategory}
        title="Xác nhận xóa danh mục sản phẩm"
        message={
          confirmDeleteCategory
            ? `Bạn có chắc chắn muốn xóa danh mục "${confirmDeleteCategory.name}"?`
            : ''
        }
        isLoading={deleteCategoryMutation.isPending}
        errorMessage={deleteError}
        onConfirm={() => {
          if (confirmDeleteCategory) {
            deleteCategoryMutation.mutate(confirmDeleteCategory.id);
          }
        }}
        onCancel={() => {
          setConfirmDeleteCategory(null);
          setDeleteError(null);
        }}
      />
    </div>
  );
}
