import React, { useState, useMemo, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useCafe } from '../../context/CafeContext';
import { MenuItem, MenuItemCategory, MENU_CATEGORIES, RecipeIngredient } from '../../types';
import { Plus, Check, X, Edit, ToggleLeft, ToggleRight, Coffee, Trash2 } from 'lucide-react';
import { CustomSelect } from '../common/CustomSelect';
import { useModalClose } from '../../hooks/useModalClose';
import { getMenuItemImage, getCategoryImageUrl, CATEGORY_IMAGE_MAP, DEFAULT_MENU_IMAGE } from '../../utils/menuImages';
import { ImageUploadButton } from '../common/ImageUploadButton';

/** True when the photo is one of our built-in category photos, not one uploaded for this item. */
const isCategoryPhoto = (url: string) =>
  !url || url === DEFAULT_MENU_IMAGE || (Object.values(CATEGORY_IMAGE_MAP) as string[]).includes(url);

const CATEGORIES: Exclude<MenuItemCategory, 'All'>[] = [...MENU_CATEGORIES];

export const AdminMenu: React.FC = () => {
  const { menuItems, addMenuItem, updateMenuItem, toggleMenuItemAvailability, stockItems } = useCafe();

  const [activeCategory, setActiveCategory] = useState<string>('All');
  const [availability, setAvailability] = useState<'all' | 'available' | 'unavailable'>('all');
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingItem, setEditingItem] = useState<MenuItem | null>(null);

  const displayedCategories = CATEGORIES;

  // Form State
  const [name, setName] = useState('');
  const [category, setCategory] = useState<Exclude<MenuItemCategory, 'All'>>(MENU_CATEGORIES[0]);
  const [image, setImage] = useState('');
  const [price, setPrice] = useState('');
  const [description, setDescription] = useState('');
  const [ingredients, setIngredients] = useState<RecipeIngredient[]>([]);

  const modalCategories = CATEGORIES;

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
  const filteredItems = categoryItems.filter(
    (item) => availability === 'all' || item.available === (availability === 'available')
  );

  const handleOpenAdd = () => {
    const defaultCat = MENU_CATEGORIES[0];
    setName('');
    setCategory(defaultCat);
    setImage(getCategoryImageUrl(defaultCat));
    setPrice('');
    setDescription('');
    setIngredients([]);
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
    setIngredients(item.ingredients || []);
    setShowAddModal(true);
  };

  const handleSaveSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !price) return;

    const parsedIngredients = ingredients.map(ing => ({
      ...ing,
      amount: parseFloat(ing.amount as unknown as string) || 0
    }));

    const finalImage = image.trim() || getCategoryImageUrl(category);

    if (editingItem) {
      updateMenuItem(editingItem.id, {
        name: name.trim(),
        category,
        price: parseFloat(price) || 0,
        description: description.trim() || "",
        image: finalImage,
        ingredients: parsedIngredients,
      });
    } else {
      addMenuItem({
        name: name.trim(),
        category,
        price: parseFloat(price) || 0,
        available: true,
        description: description.trim() || "",
        image: finalImage,
        ingredients: parsedIngredients,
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
          <p className="text-xs text-stone-500">Configure catalog prices, categories, and active recipes</p>
        </div>

        <button
          id="add-menu-item-btn"
          onClick={handleOpenAdd}
          className="btn-interactive w-full sm:w-auto px-4 py-2.5 bg-gradient-to-r from-amber-600 to-amber-700 hover:from-amber-700 hover:to-amber-800 text-white font-black text-xs rounded-xl shadow-md shadow-amber-600/15 flex items-center justify-center space-x-1.5 transition-all whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          <span>Add Menu Item</span>
        </button>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        {/* Category Pills */}
        <div className="flex space-x-2 overflow-x-auto pb-1 no-scrollbar flex-1">
          <button
            onClick={() => setActiveCategory('All')}
            className={`btn-interactive px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all border ${activeCategory === 'All'
                ? 'bg-amber-100 text-amber-900 border-amber-300 font-bold shadow-2xs'
                : 'bg-white border-[#EFE7DA] text-stone-600 hover:bg-[#FAF7F2]'
              }`}
          >
            All Items
          </button>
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
                className={`btn-interactive px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all border ${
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

      {/* Availability Filter */}
      <div className="flex flex-wrap gap-2">
        {availabilityFilters.map((f) => (
          <button
            key={f.id}
            onClick={() => setAvailability(f.id)}
            className={`btn-interactive px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition-all border ${
              availability === f.id ? f.active : 'bg-white border-[#EFE7DA] text-stone-600 hover:bg-[#FAF7F2]'
            }`}
          >
            {f.label} ({f.count})
          </button>
        ))}
      </div>

      {filteredItems.length === 0 && (
        <p className="text-center text-sm text-stone-400 py-12">No items found.</p>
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
                    <span className="text-[10px] font-bold uppercase tracking-wider text-amber-800 bg-amber-50 px-2 py-0.5 rounded-md border border-amber-200">
                      {item.category}
                    </span>
                  </div>
                  <h3 className="font-extrabold text-stone-900 text-base mt-1.5 leading-snug">{item.name}</h3>
                </div>
                <span className="text-sm font-black text-emerald-800 bg-emerald-50 px-2.5 py-0.5 rounded-lg border border-emerald-200 shadow-2xs shrink-0">
                  ₹{item.price}
                </span>
              </div>

              {item.description && (
                <p className="text-xs text-stone-500 mt-1.5 line-clamp-2">{item.description}</p>
              )}

              {/* Connected Ingredients hint */}
              {item.ingredients && item.ingredients.length > 0 && (
                <div className="mt-3 pt-2 border-t border-stone-100 text-[11px] text-stone-400">
                  <span className="font-medium">Uses: </span>
                  {item.ingredients.map((ing) => `${ing.stockItemName}`).join(', ')}
                </div>
              )}
            </div>

            {/* Actions: Enable/Disable & Edit */}
            <div className="mt-4 pt-3 border-t border-stone-100 flex items-center justify-between">
              <button
                onClick={() => toggleMenuItemAvailability(item.id)}
                className={`btn-interactive flex items-center space-x-1.5 text-xs font-bold px-2.5 py-1 rounded-lg transition-colors ${item.available
                    ? 'text-emerald-700 bg-emerald-50 hover:bg-emerald-100'
                    : 'text-stone-500 bg-stone-100 hover:bg-stone-200'
                  }`}
              >
                {item.available ? <ToggleRight className="w-4 h-4 text-emerald-600" /> : <ToggleLeft className="w-4 h-4" />}
                <span>{item.available ? 'Available' : 'Out of Stock'}</span>
              </button>

              <button
                onClick={() => handleOpenEdit(item)}
                className="btn-interactive text-xs font-semibold text-stone-600 hover:text-stone-900 px-2.5 py-1 rounded-lg hover:bg-stone-100 flex items-center space-x-1"
              >
                <Edit className="w-3.5 h-3.5" />
                <span>Edit</span>
              </button>
            </div>
          </div>
        ))}
      </div>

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
                      onChange={(val) => {
                        const newCat = val as Exclude<MenuItemCategory, 'All'>;
                        setCategory(newCat);
                        // keep an uploaded photo; only the built-in category photo follows the category
                        if (isCategoryPhoto(image)) setImage(getCategoryImageUrl(newCat));
                      }}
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

                {/* Item photo: uploaded to Cloudinary, or the built-in category photo */}
                <div>
                  <label className="block font-semibold text-stone-700 mb-1">Item Photo</label>
                  <div className="flex items-center gap-3.5 p-2.5 bg-stone-50 rounded-xl border border-stone-200">
                    <div className="w-16 h-16 rounded-xl bg-white border border-stone-200 p-1 flex items-center justify-center shadow-2xs shrink-0 overflow-hidden">
                      <img
                        src={image || getCategoryImageUrl(category)}
                        alt="Item photo preview"
                        className={isCategoryPhoto(image) ? 'max-h-full max-w-full object-contain' : 'w-full h-full object-cover rounded-lg'}
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-xs font-bold text-stone-800">
                        {isCategoryPhoto(image) ? `${category} photo (default)` : 'Own photo'}
                      </div>
                      <div className="text-[11px] text-stone-500 mb-1.5">
                        {isCategoryPhoto(image)
                          ? 'Upload a photo of this item, or keep the category photo.'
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
                            onClick={() => setImage(getCategoryImageUrl(category))}
                            className="px-3 py-1.5 rounded-lg border border-stone-300 hover:bg-stone-100 text-stone-700 text-xs font-bold"
                          >
                            Use category photo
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

                {/* Recipe / Ingredients Section */}
                <div className="pt-2 border-t border-stone-200">
                  <div className="flex items-center justify-between mb-2">
                    <label className="block font-semibold text-stone-700">Recipe / Ingredients</label>
                    <button
                      type="button"
                      onClick={() => setIngredients([...ingredients, { stockItemId: '', stockItemName: '', amount: 0, unit: '' }])}
                      className="text-amber-600 hover:text-amber-700 text-xs font-bold flex items-center"
                    >
                      <Plus className="w-3 h-3 mr-1" /> Add
                    </button>
                  </div>
                  {ingredients.length === 0 ? (
                    <div className="text-xs text-stone-400 italic mb-2">No ingredients added. Stock will not be auto-managed for this item.</div>
                  ) : (
                    <div className="space-y-2 mb-2">
                      {ingredients.map((ing, idx) => (
                        <div key={idx} className="flex items-center gap-2">
                          <div className="flex-1 min-w-0">
                            <CustomSelect
                              value={ing.stockItemId}
                              onChange={(val) => {
                                const selectedItem = stockItems.find((s) => s.id === val);
                                const newIngs = [...ingredients];
                                newIngs[idx].stockItemId = val;
                                newIngs[idx].stockItemName = selectedItem ? selectedItem.name : '';
                                newIngs[idx].unit = selectedItem ? selectedItem.unit : '';
                                setIngredients(newIngs);
                              }}
                              options={stockItems
                                .map((s) => ({ value: s.id, label: `${s.name} (${s.unit})` }))}
                              placeholder="Select Material"
                              placement="top"
                              searchable
                            />
                          </div>
                          <input
                            type="number"
                            step="any"
                            required
                            min="0"
                            placeholder={`Amt${ing.unit ? ` (${ing.unit})` : ''}`}
                            value={ing.amount === 0 && (ing as any)._raw === undefined ? '' : ((ing as any)._raw ?? ing.amount)}
                            onChange={(e) => {
                              const newIngs = [...ingredients];
                              (newIngs[idx] as any)._raw = e.target.value;
                              newIngs[idx].amount = parseFloat(e.target.value) || 0;
                              setIngredients(newIngs);
                            }}
                            className="w-20 sm:w-28 shrink-0 px-2 py-1.5 text-xs bg-stone-50 border border-stone-200 rounded-lg focus:ring-1 focus:ring-amber-500 focus:outline-hidden"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const newIngs = [...ingredients];
                              newIngs.splice(idx, 1);
                              setIngredients(newIngs);
                            }}
                            className="p-1.5 text-red-500 hover:bg-red-50 rounded-lg shrink-0"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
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
