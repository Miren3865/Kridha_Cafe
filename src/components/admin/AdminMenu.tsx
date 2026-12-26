import React, { useState, useMemo, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useCafe } from '../../context/CafeContext';
import { ItemSubtitle } from '../common/ItemSubtitle';
import { MenuItem, MenuItemCategory, MENU_CATEGORIES } from '../../types';
import { Search, Plus, Check, X, Edit, Trash2, ToggleLeft, ToggleRight, Coffee, Image as ImageIcon } from 'lucide-react';
import { CustomSelect } from '../common/CustomSelect';
import { useModalClose } from '../../hooks/useModalClose';
import { getMenuItemImage, getCategoryImageUrl, CATEGORY_IMAGE_MAP, DEFAULT_MENU_IMAGE } from '../../utils/menuImages';
import { ConfirmModal } from '../common/ConfirmModal';
import { deleteCategory, saveCategory, watchCategories } from '../../services/menuCategories';
import { ImageUploadButton } from '../common/ImageUploadButton';

/** True when the photo is one of our built-in category photos, not one uploaded for this item. */
const isCategoryPhoto = (url: string) =>
  !url || url === DEFAULT_MENU_IMAGE || (Object.values(CATEGORY_IMAGE_MAP) as string[]).includes(url);

type Category = Exclude<MenuItemCategory, 'All'>;

export const AdminMenu: React.FC = () => {
  const { menuItems, addMenuItem, updateMenuItem, toggleMenuItemAvailability, addToast } = useCafe();

  const [activeCategory, setActiveCategory] = useState<string>('All');
  const [availability, setAvailability] = useState<'all' | 'available' | 'unavailable'>('all');
  const [search, setSearch] = useState('');
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingItem, setEditingItem] = useState<MenuItem | null>(null);

  // the built-in categories and those added here, less the deleted ones, and any an item has
  const [changes, setChanges] = useState<{ names: string[]; removed: string[] }>({ names: [], removed: [] });
  useEffect(() => watchCategories(setChanges), []);
  const displayedCategories = useMemo(
    () => {
      const used = new Set<string>(menuItems.map((i) => i.category));
      return [...new Set<string>([...MENU_CATEGORIES, ...changes.names, ...used])].filter(
        (c) => c && (used.has(c) || !changes.removed.includes(c))
      ) as Category[];
    },
    [changes, menuItems]
  );

  // Add Category form
  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [newCategory, setNewCategory] = useState('');
  const [categoryError, setCategoryError] = useState('');
  const [savingCategory, setSavingCategory] = useState(false);
  const closeCategoryModal = () => setShowCategoryModal(false);
  useModalClose(closeCategoryModal, showCategoryModal);
  const openCategoryModal = () => {
    setNewCategory('');
    setCategoryError('');
    setShowCategoryModal(true);
  };
  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = newCategory.trim().replace(/\s+/g, ' ').toUpperCase();
    if (!name || savingCategory) return;
    if (name === 'ALL' || displayedCategories.some((c) => c.toUpperCase() === name)) {
      setCategoryError('This category already exists.');
      return;
    }
    setSavingCategory(true);
    try {
      await saveCategory(name);
      setActiveCategory(name);
      setShowCategoryModal(false);
      addToast('Category added');
    } catch (err) {
      console.error(err);
      setCategoryError('Category could not be saved. Please try again.');
    } finally {
      setSavingCategory(false);
    }
  };

  // Form State
  const [name, setName] = useState('');
  const [category, setCategory] = useState<Exclude<MenuItemCategory, 'All'>>(MENU_CATEGORIES[0]);
  const [image, setImage] = useState('');
  const [price, setPrice] = useState('');
  const [description, setDescription] = useState('');

  const modalCategories = displayedCategories;

  // a category without items can be deleted (not while the menu is still loading)
  const canDeleteCategory =
    activeCategory !== 'All' && menuItems.length > 0 && !menuItems.some((i) => i.category === activeCategory);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const handleDeleteCategory = async () => {
    setConfirmDelete(false);
    if (!canDeleteCategory) return;
    try {
      await deleteCategory(activeCategory);
      setActiveCategory('All');
      addToast('Category deleted');
    } catch (err) {
      console.error(err);
      addToast('Category could not be deleted. Please try again.', 'error');
    }
  };

  const handleCloseModal = () => setShowAddModal(false);
  useModalClose(handleCloseModal, showAddModal);

  const categoryItems = menuItems.filter(
    (item) => activeCategory === 'All' || item.category === activeCategory
  );
  const availableCount = categoryItems.filter((item) => item.available).length;
  const availabilityFilters = [
    { id: 'all', label: 'All', count: categoryItems.length, active: 'bg-stone-900 text-white border-stone-900' },
    { id: 'available', label: 'Available', count: availableCount, active: 'bg-emerald-600 text-white border-emerald-600' },
    { id: 'unavailable', label: 'Not Available', count: categoryItems.length - availableCount, active: 'bg-rose-500 text-white border-rose-500' },
  ] as const;
  // a search looks in the whole menu, by the English or the Gujarati name
  const wanted = search.trim().toLowerCase();
  const filteredItems = (wanted ? menuItems.filter((item) => `${item.name} ${item.description ?? ''}`.toLowerCase().includes(wanted)) : categoryItems).filter(
    (item) => availability === 'all' || item.available === (availability === 'available')
  );

  const handleOpenAdd = () => {
    // the category being looked at
    const defaultCat = displayedCategories.find((c) => c === activeCategory) ?? displayedCategories[0] ?? MENU_CATEGORIES[0];
    setName('');
    setCategory(defaultCat);
    setImage('');
    setPrice('');
    setDescription('');
    setEditingItem(null);
    setShowAddModal(true);
  };

  const handleOpenEdit = (item: MenuItem) => {
    setEditingItem(item);
    setName(item.name);
    setCategory(item.category);
    setImage(getMenuItemImage(item));
    setPrice(item.price > 0 ? item.price.toString() : '');
    setDescription(item.description || '');
    setShowAddModal(true);
  };

  const handleSaveSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !price) return;

    // without its own photo an item is shown with the photo of its category
    const finalImage = isCategoryPhoto(image) ? getCategoryImageUrl(category) : image.trim();

    if (editingItem) {
      updateMenuItem(editingItem.id, {
        name: name.trim(),
        category,
        price: parseFloat(price) || 0,
        description: description.trim() || "",
        image: finalImage,
      });
    } else {
      addMenuItem({
        name: name.trim(),
        category,
        price: parseFloat(price) || 0,
        available: true,
        description: description.trim() || "",
        image: finalImage,
      });
    }

    setShowAddModal(false);
  };

  return (
    <div className="space-y-6 animate-page-enter">
      {/* Header & Add Button */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-extrabold text-stone-900 tracking-tight">MENU MANAGEMENT</h2>
          <p className="text-xs text-stone-500">Configure catalog prices and categories</p>
        </div>

        <div className="grid grid-cols-2 sm:flex gap-2">
        <button
          id="add-category-btn"
          onClick={openCategoryModal}
          className="btn-interactive w-full sm:w-auto min-h-11 px-3 sm:px-4 bg-gradient-to-r from-amber-700 to-amber-800 hover:from-amber-800 hover:to-amber-900 text-white font-black text-xs rounded-xl shadow-md shadow-amber-600/15 flex items-center justify-center space-x-1.5 transition-all whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          <span>Add Category</span>
        </button>
        <button
          id="add-menu-item-btn"
          onClick={handleOpenAdd}
          className="btn-interactive w-full sm:w-auto min-h-11 px-3 sm:px-4 bg-gradient-to-r from-amber-700 to-amber-800 hover:from-amber-800 hover:to-amber-900 text-white font-black text-xs rounded-xl shadow-md shadow-amber-600/15 flex items-center justify-center space-x-1.5 transition-all whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          <span>Add Menu Item</span>
        </button>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        {/* Category Pills: All Items stays put, only the categories scroll */}
        <div className="flex items-center flex-1 min-w-0">
          <button
            onClick={() => setActiveCategory('All')}
            className={`btn-interactive shrink-0 min-h-10 px-3.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all border ${activeCategory === 'All'
                ? 'bg-amber-100 text-amber-900 border-amber-300 font-bold shadow-2xs'
                : 'bg-white border-[#EFE7DA] text-stone-600 hover:bg-[#FAF7F2]'
              }`}
          >
            All Items
          </button>
          <div className="flex space-x-2 overflow-x-auto py-2 -my-2 px-2 no-scrollbar flex-1 min-w-0">
          {displayedCategories.map((cat) => {
            const isCatActive = activeCategory === cat;
            let activeColor = 'bg-amber-100 text-amber-900 border-amber-300';
            if (cat.includes('Coffee') || cat.includes('Tea')) activeColor = 'bg-amber-100 text-amber-900 border-amber-300';
            else if (cat.includes('Dessert') || cat.includes('Cheesecake') || cat.includes('Brownie')) activeColor = 'bg-rose-100 text-rose-900 border-rose-300';
            else if (cat.includes('Pizza') || cat.includes('Pasta')) activeColor = 'bg-yellow-100 text-yellow-900 border-yellow-300';
            else if (cat.includes('Burger') || cat.includes('Sandwich') || cat.includes('Frankie') || cat.includes('Fries')) activeColor = 'bg-orange-100 text-orange-900 border-orange-300';
            else if (cat.includes('Shake') || cat.includes('Mocktail') || cat.includes('Drink')) activeColor = 'bg-sky-100 text-sky-900 border-sky-300';
            else activeColor = 'bg-emerald-100 text-emerald-900 border-emerald-300';

            return (
              <button
                key={cat}
                onClick={() => setActiveCategory(cat)}
                className={`btn-interactive min-h-10 px-3.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all border ${
                  isCatActive
                    ? `${activeColor} font-bold shadow-2xs`
                    : 'bg-white border-[#EFE7DA] text-stone-600 hover:bg-[#FAF7F2]'
                }`}
              >
                {cat}
              </button>
            );
          })}
          </div>
        </div>

      </div>

      <label className="flex min-h-12 items-center gap-3 rounded-2xl bg-white px-4 ring-1 ring-stone-200 focus-within:ring-2 focus-within:ring-amber-500">
        <Search className="h-4 w-4 shrink-0 text-amber-700" />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search item..."
          aria-label="Search item..."
          className="w-full bg-transparent text-sm text-stone-900 outline-none placeholder:text-stone-500"
        />
      </label>

      {/* Availability Filter */}
      <div className="flex flex-wrap gap-2">
        {availabilityFilters.map((f) => (
          <button
            key={f.id}
            onClick={() => setAvailability(f.id)}
            className={`btn-interactive min-h-10 px-3.5 rounded-full text-xs font-bold whitespace-nowrap transition-all border ${
              availability === f.id ? f.active : 'bg-white border-[#EFE7DA] text-stone-600 hover:bg-[#FAF7F2]'
            }`}
          >
            {f.label} ({f.count})
          </button>
        ))}
      </div>

      {filteredItems.length === 0 && (
        <div className="flex flex-col items-center gap-4 py-12">
          <p className="text-center text-sm text-stone-400">No items found.</p>
          {canDeleteCategory && (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="btn-interactive px-4 py-2.5 bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 font-bold text-xs rounded-xl flex items-center gap-1.5"
            >
              <Trash2 className="w-4 h-4" />
              <span>Delete Category</span>
            </button>
          )}
        </div>
      )}

      {/* Menu Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredItems.map((item, idx) => (
          <div
            key={item.id}
            style={{ animationDelay: `${(idx % 12) * 35}ms` }}
            className={`card-interactive bg-white rounded-2xl border border-stone-200/90 p-4 shadow-sm flex flex-col justify-between`}
          >
            <div>
              {/* Category / Item Image with uniform pure white background */}
              <div className="w-full h-36 bg-white rounded-xl border border-stone-200/70 p-2 mb-3.5 flex items-center justify-center overflow-hidden shadow-2xs group relative">
                <img
                  src={getMenuItemImage(item)}
                  alt={item.name}
                  className="max-h-full max-w-full object-contain transition-transform duration-300 group-hover:scale-105"
                  loading="lazy"
                  onError={(e) => {
                    const target = e.currentTarget;
                    const fallback = getCategoryImageUrl(item.category);
                    if (target.src !== fallback) {
                      target.src = fallback;
                    }
                  }}
                />
              </div>

              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-amber-800 bg-amber-50 px-2 py-0.5 rounded-md border border-amber-200">
                      {item.category}
                    </span>
                  </div>
                  <h3 className="font-extrabold text-stone-900 text-base mt-1.5 leading-snug">{item.name}</h3>
                </div>
                <span className="text-sm font-black text-emerald-800 bg-emerald-50 px-2.5 py-0.5 rounded-lg border border-emerald-200 shadow-2xs shrink-0">
                  ₹{item.price}
                </span>
              </div>

              <ItemSubtitle item={item} className="text-xs text-stone-500 mt-1.5 line-clamp-2" />
            </div>

            {/* Actions: Enable/Disable & Edit */}
            <div className="mt-4 pt-3 border-t border-stone-100 flex items-center justify-between">
              <button
                onClick={() => toggleMenuItemAvailability(item.id)}
                className={`btn-interactive flex items-center space-x-1.5 text-xs font-bold min-h-10 px-3 rounded-lg transition-colors ${item.available
                    ? 'text-emerald-700 bg-emerald-50 hover:bg-emerald-100'
                    : 'text-stone-500 bg-stone-100 hover:bg-stone-200'
                  }`}
              >
                {item.available ? <ToggleRight className="w-4 h-4 text-emerald-600" /> : <ToggleLeft className="w-4 h-4" />}
                <span>{item.available ? 'Available' : 'Out of Stock'}</span>
              </button>

              <button
                onClick={() => handleOpenEdit(item)}
                className="btn-interactive text-xs font-semibold text-stone-600 hover:text-stone-900 min-h-10 px-3 rounded-lg hover:bg-stone-100 flex items-center space-x-1"
              >
                <Edit className="w-3.5 h-3.5" />
                <span>Edit</span>
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Add Category Modal */}
      {showCategoryModal &&
        createPortal(
          <div className="fixed inset-0 z-[100] bg-stone-900/35 backdrop-blur-md overflow-y-auto animate-fade-in flex items-center justify-center p-4" onClick={closeCategoryModal}>
            <div className="bg-white rounded-3xl max-w-sm w-full shadow-2xl border border-stone-200/80 animate-modal-spring overflow-hidden my-auto" onClick={(e) => e.stopPropagation()}>
              <div className="p-4 border-b border-stone-200/80 flex items-center justify-between bg-stone-50/80">
                <h3 className="font-extrabold text-stone-900 text-base">Add Category</h3>
                <button type="button" aria-label="Close" onClick={closeCategoryModal} className="btn-interactive p-1.5 rounded-xl text-stone-400 hover:text-stone-700">
                  <X className="w-5 h-5" />
                </button>
              </div>
              <form onSubmit={handleSaveCategory} className="p-5 space-y-4 text-xs sm:text-sm">
                <div>
                  <label htmlFor="new-category" className="block font-semibold text-stone-700 mb-1">Category Name *</label>
                  <input
                    id="new-category"
                    type="text"
                    required
                    autoFocus
                    maxLength={30}
                    value={newCategory}
                    onChange={(e) => {
                      setNewCategory(e.target.value);
                      setCategoryError('');
                    }}
                    placeholder="e.g. PIZZA"
                    className="w-full px-3 py-2 uppercase placeholder:normal-case bg-stone-50 border border-stone-200 rounded-xl focus:ring-1 focus:ring-amber-500 focus:outline-hidden"
                  />
                  {categoryError && <p role="alert" className="mt-1.5 text-xs font-semibold text-rose-600">{categoryError}</p>}
                  <p className="mt-1.5 text-[11px] text-stone-500">Customers see it once it has an item.</p>
                </div>
                <div className="flex items-center justify-end space-x-2">
                  <button type="button" onClick={closeCategoryModal} className="px-4 py-2 bg-stone-100 hover:bg-stone-200 text-stone-700 rounded-xl font-semibold text-xs">
                    Cancel
                  </button>
                  <button type="submit" disabled={savingCategory} className="px-5 py-2 bg-amber-600 hover:bg-amber-700 disabled:opacity-60 text-white rounded-xl font-bold text-xs shadow-xs">
                    Add Category
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}

      {createPortal(
        <ConfirmModal
          isOpen={confirmDelete}
          title="Delete Category?"
          message={`${activeCategory} will be removed from the category list. You can add it again later.`}
          confirmText="Delete Category"
          isDestructive
          onConfirm={handleDeleteCategory}
          onCancel={() => setConfirmDelete(false)}
        />,
        document.body
      )}

      {/* Add/Edit Modal */}
      {showAddModal &&
        createPortal(
          <div className="fixed inset-0 z-[100] bg-stone-900/35 backdrop-blur-md overflow-y-auto animate-fade-in flex items-center justify-center p-4" onClick={handleCloseModal}>
            <div className="bg-white rounded-3xl max-w-md w-full shadow-2xl border border-stone-200/80 animate-modal-spring overflow-hidden my-auto" onClick={e => e.stopPropagation()}>
              <div className="p-4 border-b border-stone-200/80 flex items-center justify-between bg-stone-50/80">
                <h3 className="font-extrabold text-stone-900 text-base">
                  {editingItem ? 'Edit Menu Item' : '+ Add New Menu Item'}
                </h3>
                <button
                  onClick={() => setShowAddModal(false)}
                  className="btn-interactive p-1.5 rounded-xl text-stone-400 hover:text-stone-700"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleSaveSubmit} className="p-5 space-y-4 text-xs sm:text-sm">
                <div>
                  <label className="block font-semibold text-stone-700 mb-1">Item Name *</label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Flat White, Club Sandwich..."
                    className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl focus:ring-1 focus:ring-amber-500 focus:outline-hidden"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-stone-700 mb-1">Category</label>
                    <CustomSelect
                      value={category}
                      onChange={(val) => setCategory(val as Exclude<MenuItemCategory, 'All'>)}
                      options={modalCategories.map((cat) => ({ value: cat, label: cat }))}
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-stone-700 mb-1">Price (₹) *</label>
                    <input
                      type="number"
                      required
                      min="1"
                      value={price}
                      onChange={(e) => setPrice(e.target.value)}
                      placeholder="Enter price"
                      className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl focus:ring-1 focus:ring-amber-500 focus:outline-hidden"
                    />
                  </div>
                </div>

                {/* Item photo, uploaded to Cloudinary */}
                <div>
                  <label className="block font-semibold text-stone-700 mb-1">Item Photo</label>
                  <div className="flex items-center gap-3.5 p-2.5 bg-stone-50 rounded-xl border border-stone-200">
                    <div className="w-16 h-16 rounded-xl bg-white border border-stone-200 p-1 flex items-center justify-center shadow-2xs shrink-0 overflow-hidden">
                      {isCategoryPhoto(image) ? (
                        <ImageIcon className="w-6 h-6 text-stone-300" />
                      ) : (
                        <img src={image} alt="Item photo preview" className="w-full h-full object-cover rounded-lg" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-xs font-bold text-stone-800">
                        {isCategoryPhoto(image) ? 'No photo added' : 'Photo added'}
                      </div>
                      <div className="text-[11px] text-stone-500 mb-1.5">
                        {isCategoryPhoto(image)
                          ? 'Upload a photo of this item.'
                          : 'Shown on the customer menu and order screens.'}
                      </div>
                      <div className="flex flex-wrap items-start gap-2">
                        <ImageUploadButton
                          tag="menu"
                          label={isCategoryPhoto(image) ? 'Upload photo' : 'Change photo'}
                          onUploaded={setImage}
                        />
                        {!isCategoryPhoto(image) && (
                          <button
                            type="button"
                            onClick={() => setImage('')}
                            className="px-3 py-1.5 rounded-lg border border-stone-300 hover:bg-stone-100 text-stone-700 text-xs font-bold"
                          >
                            Remove photo
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block font-semibold text-stone-700 mb-1">Description</label>
                  <textarea
                    rows={2}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Short appetizing description..."
                    className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl focus:ring-1 focus:ring-amber-500 focus:outline-hidden"
                  />
                </div>

                <div className="pt-2 flex items-center justify-end space-x-2">
                  <button
                    type="button"
                    onClick={() => setShowAddModal(false)}
                    className="px-4 py-2 bg-stone-100 hover:bg-stone-200 text-stone-700 rounded-xl font-semibold text-xs"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    id="save-menu-item-btn"
                    className="px-5 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-xl font-bold text-xs shadow-xs"
                  >
                    {editingItem ? 'Save Changes' : 'Add Item'}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
