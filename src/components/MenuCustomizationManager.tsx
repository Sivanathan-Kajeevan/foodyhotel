import React, { useState, useMemo } from 'react';
import {
  SlidersHorizontal,
  Plus,
  Trash2,
  Edit2,
  Check,
  X,
  AlertCircle,
  Save,
  RotateCcw,
  Sparkles,
  Search,
  Flame,
  CheckCircle2,
  Coffee,
  HelpCircle,
} from 'lucide-react';
import { FoodItem, CustomizationGroup, CustomizationOption } from '../types/foody';
import { updateFoodCustomizations } from '../api/client';
import { getDefaultCustomizationsForFood } from '../data/customizationDefaults';

interface MenuCustomizationManagerProps {
  foodItems: FoodItem[];
  onFoodItemUpdated: (updated: FoodItem) => void;
  showFeedback: (msg: string, type?: 'success' | 'error') => void;
}

export const MenuCustomizationManager: React.FC<MenuCustomizationManagerProps> = ({
  foodItems,
  onFoodItemUpdated,
  showFeedback,
}) => {
  const [selectedFoodId, setSelectedFoodId] = useState<string>(
    foodItems.length > 0 ? foodItems[0].id : ''
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [isSaving, setIsSaving] = useState(false);

  // Active editable groups for the selected food item
  const selectedFood = useMemo(
    () => foodItems.find((f) => f.id === selectedFoodId) || foodItems[0],
    [foodItems, selectedFoodId]
  );

  const [editableGroups, setEditableGroups] = useState<CustomizationGroup[]>([]);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);

  // Sync editable groups when selected food changes
  React.useEffect(() => {
    if (selectedFood) {
      const groups =
        selectedFood.customizationGroups && selectedFood.customizationGroups.length > 0
          ? JSON.parse(JSON.stringify(selectedFood.customizationGroups))
          : getDefaultCustomizationsForFood(selectedFood);
      setEditableGroups(groups);
      setHasUnsavedChanges(false);
    }
  }, [selectedFood?.id]);

  // Categories list for filtering
  const categories = useMemo(() => {
    const set = new Set<string>();
    foodItems.forEach((f) => {
      if (f.categoryName) set.add(f.categoryName);
    });
    return Array.from(set);
  }, [foodItems]);

  // Filtered food items
  const filteredFoodItems = useMemo(() => {
    return foodItems.filter((f) => {
      const matchesSearch =
        f.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        f.description.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesCat = selectedCategory === 'all' || f.categoryName === selectedCategory;
      return matchesSearch && matchesCat;
    });
  }, [foodItems, searchQuery, selectedCategory]);

  // Modal / Form state for Adding a New Group
  const [showAddGroupModal, setShowAddGroupModal] = useState(false);
  const [newGroupName, setNewGroupName] = useState('');
  const [newGroupType, setNewGroupType] = useState<'single' | 'multiple'>('single');
  const [newGroupRequired, setNewGroupRequired] = useState(true);
  const [newGroupMin, setNewGroupMin] = useState<number>(0);
  const [newGroupMax, setNewGroupMax] = useState<number>(3);

  // Add Option temporary inputs state: key is groupId, value is option draft
  const [addingOptionForGroup, setAddingOptionForGroup] = useState<string | null>(null);
  const [draftOptName, setDraftOptName] = useState('');
  const [draftOptPrice, setDraftOptPrice] = useState('0');
  const [draftOptChillies, setDraftOptChillies] = useState<number>(0);

  // Handle Save
  const handleSaveCustomizations = async () => {
    if (!selectedFood) return;
    setIsSaving(true);
    try {
      const updated = await updateFoodCustomizations(selectedFood.id, editableGroups);
      onFoodItemUpdated(updated);
      setHasUnsavedChanges(false);
      showFeedback(`Customizations updated for "${selectedFood.name}"!`, 'success');
    } catch (err: any) {
      showFeedback(err.message || 'Failed to save customizations', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  // Reset to Sri Lankan defaults
  const handleResetToDefaults = () => {
    if (!selectedFood) return;
    const defaults = getDefaultCustomizationsForFood(selectedFood);
    setEditableGroups(defaults);
    setHasUnsavedChanges(true);
    showFeedback(`Loaded default customization groups for ${selectedFood.name}`);
  };

  // Group handlers
  const handleAddGroup = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newGroupName.trim()) return;

    const newGroup: CustomizationGroup = {
      id: `grp-${Date.now()}`,
      name: newGroupName.trim(),
      type: newGroupType,
      required: newGroupRequired,
      minSelections: newGroupType === 'multiple' ? newGroupMin : undefined,
      maxSelections: newGroupType === 'multiple' ? newGroupMax : undefined,
      displayOrder: editableGroups.length + 1,
      options: [],
    };

    setEditableGroups((prev) => [...prev, newGroup]);
    setHasUnsavedChanges(true);
    setNewGroupName('');
    setShowAddGroupModal(false);
  };

  const handleDeleteGroup = (groupId: string) => {
    setEditableGroups((prev) => prev.filter((g) => g.id !== groupId));
    setHasUnsavedChanges(true);
  };

  const handleUpdateGroupMeta = (
    groupId: string,
    updates: Partial<CustomizationGroup>
  ) => {
    setEditableGroups((prev) =>
      prev.map((g) => (g.id === groupId ? { ...g, ...updates } : g))
    );
    setHasUnsavedChanges(true);
  };

  // Option handlers
  const handleAddOption = (groupId: string) => {
    if (!draftOptName.trim()) return;
    const priceNum = Math.max(0, Math.round(Number(draftOptPrice) || 0));

    const newOpt: CustomizationOption = {
      id: `opt-${Date.now()}`,
      name: draftOptName.trim(),
      priceDelta: priceNum,
      chillies: draftOptChillies > 0 ? draftOptChillies : undefined,
      isAvailable: true,
    };

    setEditableGroups((prev) =>
      prev.map((g) =>
        g.id === groupId
          ? {
              ...g,
              options: [...g.options, newOpt],
            }
          : g
      )
    );

    setDraftOptName('');
    setDraftOptPrice('0');
    setDraftOptChillies(0);
    setAddingOptionForGroup(null);
    setHasUnsavedChanges(true);
  };

  const handleDeleteOption = (groupId: string, optionId: string) => {
    setEditableGroups((prev) =>
      prev.map((g) =>
        g.id === groupId
          ? {
              ...g,
              options: g.options.filter((o) => o.id !== optionId),
            }
          : g
      )
    );
    setHasUnsavedChanges(true);
  };

  const handleToggleOptionAvailability = (groupId: string, optionId: string) => {
    setEditableGroups((prev) =>
      prev.map((g) =>
        g.id === groupId
          ? {
              ...g,
              options: g.options.map((o) =>
                o.id === optionId ? { ...o, isAvailable: !o.isAvailable } : o
              ),
            }
          : g
      )
    );
    setHasUnsavedChanges(true);
  };

  const handleUpdateOption = (
    groupId: string,
    optionId: string,
    updates: Partial<CustomizationOption>
  ) => {
    setEditableGroups((prev) =>
      prev.map((g) =>
        g.id === groupId
          ? {
              ...g,
              options: g.options.map((o) =>
                o.id === optionId ? { ...o, ...updates } : o
              ),
            }
          : g
      )
    );
    setHasUnsavedChanges(true);
  };

  return (
    <div className="space-y-6">
      {/* Top Header Card */}
      <div className="bg-white rounded-2xl border border-stone-200/80 p-4 sm:p-6 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-2 rounded-xl bg-amber-100 text-amber-800">
              <SlidersHorizontal className="w-5 h-5" />
            </span>
            <h2 className="text-lg sm:text-xl font-bold text-stone-900">
              Menu Customization Manager
            </h2>
          </div>
          <p className="text-xs sm:text-sm text-stone-500 mt-1">
            Configure spicy levels, portion sizes, add-ons, sugar/milk levels, and dynamic pricing for any dish.
          </p>
        </div>

        {/* Global Save Controls */}
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            onClick={handleResetToDefaults}
            className="px-3.5 py-2 rounded-xl border border-stone-300 hover:bg-stone-100 text-stone-700 text-xs sm:text-sm font-semibold flex items-center gap-2 cursor-pointer transition-colors"
            title="Reset this dish's customizations to Sri Lankan recommended recipe presets"
          >
            <RotateCcw className="w-4 h-4 text-stone-500" />
            <span>Reset Defaults</span>
          </button>

          <button
            onClick={handleSaveCustomizations}
            disabled={isSaving}
            className={`px-5 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 cursor-pointer shadow-xs transition-all ${
              hasUnsavedChanges
                ? 'bg-amber-500 hover:bg-amber-600 text-stone-950 animate-pulse'
                : 'bg-stone-900 hover:bg-stone-800 text-white'
            }`}
          >
            <Save className="w-4 h-4" />
            <span>{isSaving ? 'Saving...' : hasUnsavedChanges ? 'Save Changes *' : 'Saved'}</span>
          </button>
        </div>
      </div>

      {/* Main Grid: Left Dish Picker & Right Customization Editor */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Dish Selector (4 cols) */}
        <div className="lg:col-span-4 bg-white rounded-2xl border border-stone-200/80 p-4 shadow-xs space-y-3.5">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-stone-900">Select Dish to Customize</h3>
            <span className="text-[11px] font-mono text-stone-400">
              {filteredFoodItems.length} dishes
            </span>
          </div>

          {/* Search bar */}
          <div className="relative">
            <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search dishes..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-stone-50 border border-stone-200 text-xs text-stone-900 placeholder-stone-400 focus:outline-none focus:border-amber-500"
            />
          </div>

          {/* Category Filter Pills */}
          <div className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-none text-[11px]">
            <button
              onClick={() => setSelectedCategory('all')}
              className={`px-2.5 py-1 rounded-lg font-medium whitespace-nowrap cursor-pointer transition-colors ${
                selectedCategory === 'all'
                  ? 'bg-amber-500 text-stone-950 font-bold'
                  : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
              }`}
            >
              All
            </button>
            {categories.map((c) => (
              <button
                key={c}
                onClick={() => setSelectedCategory(c)}
                className={`px-2.5 py-1 rounded-lg font-medium whitespace-nowrap cursor-pointer transition-colors ${
                  selectedCategory === c
                    ? 'bg-amber-500 text-stone-950 font-bold'
                    : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                }`}
              >
                {c}
              </button>
            ))}
          </div>

          {/* Dish list */}
          <div className="space-y-1.5 max-h-[500px] overflow-y-auto pr-1">
            {filteredFoodItems.map((food) => {
              const isSelected = selectedFood?.id === food.id;
              const groupCount = food.customizationGroups?.length || 0;
              return (
                <button
                  key={food.id}
                  onClick={() => {
                    if (hasUnsavedChanges) {
                      if (
                        !window.confirm(
                          'You have unsaved customization changes. Discard and switch dish?'
                        )
                      ) {
                        return;
                      }
                    }
                    setSelectedFoodId(food.id);
                  }}
                  className={`w-full text-left p-2.5 rounded-xl transition-all flex items-center justify-between gap-3 cursor-pointer border ${
                    isSelected
                      ? 'bg-amber-50/90 border-amber-300 ring-1 ring-amber-300/50'
                      : 'bg-stone-50/60 hover:bg-stone-100/80 border-stone-200/70'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold text-stone-900 truncate">{food.name}</p>
                    <div className="flex items-center gap-2 mt-0.5 text-[11px]">
                      <span className="text-stone-500 font-mono">
                        Rs. {food.price.toLocaleString()}
                      </span>
                      <span className="text-stone-300">•</span>
                      <span className="text-amber-700 font-medium">
                        {groupCount} {groupCount === 1 ? 'group' : 'groups'}
                      </span>
                    </div>
                  </div>
                  {isSelected && (
                    <span className="w-5 h-5 rounded-full bg-amber-500 text-stone-950 flex items-center justify-center shrink-0">
                      <Check className="w-3 h-3 stroke-[3]" />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Right Column: Customization Groups Editor (8 cols) */}
        <div className="lg:col-span-8 space-y-4">
          {/* Active Dish Banner */}
          {selectedFood && (
            <div className="bg-amber-500/10 border border-amber-300/60 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <span className="text-[10px] uppercase tracking-wider font-extrabold text-amber-800">
                  Currently Editing
                </span>
                <h3 className="text-base sm:text-lg font-black text-stone-900">
                  {selectedFood.name}
                </h3>
                <p className="text-xs text-stone-600 mt-0.5">
                  Base Price: <strong className="text-stone-900">Rs. {selectedFood.price.toLocaleString()}</strong> • Category: {selectedFood.categoryName}
                </p>
              </div>

              <button
                onClick={() => setShowAddGroupModal(true)}
                className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-stone-950 font-bold text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer shadow-xs shrink-0 transition-colors"
              >
                <Plus className="w-4 h-4" />
                <span>Add Customization Group</span>
              </button>
            </div>
          )}

          {/* Groups list */}
          {editableGroups.length === 0 ? (
            <div className="bg-white rounded-2xl border border-stone-200/80 p-8 text-center space-y-3">
              <SlidersHorizontal className="w-10 h-10 text-stone-300 mx-auto" />
              <h4 className="text-sm font-bold text-stone-800">No Customization Options Configured</h4>
              <p className="text-xs text-stone-500 max-w-md mx-auto">
                Customers will be served the standard base preparation for this dish. Click below to add options like spicy level, portions, flavours, or add-ons.
              </p>
              <div className="pt-2 flex justify-center gap-3">
                <button
                  onClick={handleResetToDefaults}
                  className="px-4 py-2 rounded-xl border border-amber-300 bg-amber-50 text-amber-900 font-bold text-xs cursor-pointer hover:bg-amber-100"
                >
                  Load Recommended Sri Lankan Defaults
                </button>
                <button
                  onClick={() => setShowAddGroupModal(true)}
                  className="px-4 py-2 rounded-xl bg-stone-900 text-white font-bold text-xs cursor-pointer hover:bg-stone-800"
                >
                  Add Custom Group
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {editableGroups.map((group, gIdx) => (
                <div
                  key={group.id}
                  className="bg-white rounded-2xl border border-stone-200/80 shadow-xs overflow-hidden transition-all"
                >
                  {/* Group Header */}
                  <div className="bg-stone-50/80 px-4 py-3 border-b border-stone-200/70 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className="w-6 h-6 rounded-lg bg-stone-200 text-stone-700 font-mono font-bold text-xs flex items-center justify-center">
                        {gIdx + 1}
                      </span>
                      <div>
                        <h4 className="text-sm font-bold text-stone-900">{group.name}</h4>
                        <div className="flex items-center gap-2 text-[10px] text-stone-500 mt-0.5">
                          <span
                            className={`px-1.5 py-0.5 rounded font-semibold ${
                              group.type === 'single'
                                ? 'bg-blue-50 text-blue-700 border border-blue-200'
                                : 'bg-purple-50 text-purple-700 border border-purple-200'
                            }`}
                          >
                            {group.type === 'single' ? 'Single Choice (Radio)' : 'Multi-Select (Checkbox)'}
                          </span>
                          <span
                            className={`px-1.5 py-0.5 rounded font-semibold ${
                              group.required
                                ? 'bg-amber-50 text-amber-800 border border-amber-200'
                                : 'bg-stone-100 text-stone-600'
                            }`}
                          >
                            {group.required ? 'Required' : 'Optional'}
                          </span>
                          {group.type === 'multiple' && group.maxSelections && (
                            <span className="text-stone-400">
                              Max: {group.maxSelections}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Group actions */}
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() =>
                          handleUpdateGroupMeta(group.id, { required: !group.required })
                        }
                        className="px-2 py-1 rounded-lg text-[11px] font-semibold border border-stone-200 hover:bg-stone-100 text-stone-700 cursor-pointer"
                        title="Toggle required vs optional"
                      >
                        {group.required ? 'Make Optional' : 'Make Required'}
                      </button>

                      <button
                        onClick={() => handleDeleteGroup(group.id)}
                        className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer transition-colors"
                        title="Delete this entire customization group"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Options List */}
                  <div className="p-4 space-y-2.5">
                    {group.options.length === 0 ? (
                      <p className="text-xs text-stone-400 italic py-2">
                        No choices added yet. Add at least one option below.
                      </p>
                    ) : (
                      <div className="divide-y divide-stone-100">
                        {group.options.map((opt) => (
                          <div
                            key={opt.id}
                            className="py-2.5 flex items-center justify-between gap-3 text-xs"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              {/* Availability Switch */}
                              <button
                                onClick={() =>
                                  handleToggleOptionAvailability(group.id, opt.id)
                                }
                                className={`w-6 h-6 rounded-md flex items-center justify-center cursor-pointer transition-colors ${
                                  opt.isAvailable
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : 'bg-stone-200 text-stone-400'
                                }`}
                                title={
                                  opt.isAvailable
                                    ? 'Available - click to disable'
                                    : 'Disabled - click to enable'
                                }
                              >
                                <Check className="w-3.5 h-3.5" />
                              </button>

                              <div className="min-w-0">
                                <span
                                  className={`font-semibold ${
                                    opt.isAvailable
                                      ? 'text-stone-900'
                                      : 'text-stone-400 line-through'
                                  }`}
                                >
                                  {opt.name}
                                </span>

                                {/* Chillies indicator if set */}
                                {opt.chillies !== undefined && opt.chillies > 0 && (
                                  <span className="ml-2 text-rose-600 font-medium inline-flex items-center gap-0.5">
                                    <Flame className="w-3 h-3 fill-rose-500" />
                                    {opt.chillies} {opt.chillies === 1 ? 'chilli' : 'chillies'}
                                  </span>
                                )}
                              </div>
                            </div>

                            {/* Price Delta + Delete */}
                            <div className="flex items-center gap-3">
                              <span
                                className={`font-mono text-xs font-bold ${
                                  opt.priceDelta > 0
                                    ? 'text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200'
                                    : 'text-stone-400'
                                }`}
                              >
                                {opt.priceDelta > 0
                                  ? `+Rs. ${opt.priceDelta}`
                                  : 'Free (+Rs. 0)'}
                              </span>

                              <button
                                onClick={() => handleDeleteOption(group.id, opt.id)}
                                className="p-1 text-stone-400 hover:text-rose-600 cursor-pointer transition-colors"
                                title="Remove this choice"
                              >
                                <X className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Add Option Trigger or Inline Form */}
                    {addingOptionForGroup === group.id ? (
                      <div className="pt-3 border-t border-stone-200/80 bg-stone-50/70 p-3 rounded-xl space-y-2.5">
                        <div className="text-[11px] font-bold text-stone-700">
                          Add New Choice to "{group.name}"
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                          <input
                            type="text"
                            placeholder="Choice name (e.g. Extra Cheese)"
                            value={draftOptName}
                            onChange={(e) => setDraftOptName(e.target.value)}
                            className="sm:col-span-6 px-3 py-1.5 rounded-lg bg-white border border-stone-300 text-xs text-stone-900 focus:outline-none focus:border-amber-500"
                            autoFocus
                          />
                          <div className="sm:col-span-3 flex items-center gap-1">
                            <span className="text-[11px] text-stone-500 font-mono">+Rs.</span>
                            <input
                              type="number"
                              min="0"
                              step="10"
                              placeholder="0"
                              value={draftOptPrice}
                              onChange={(e) => setDraftOptPrice(e.target.value)}
                              className="w-full px-2 py-1.5 rounded-lg bg-white border border-stone-300 text-xs text-stone-900 font-mono focus:outline-none focus:border-amber-500"
                            />
                          </div>

                          {/* Spicy chillies option */}
                          {group.name.toLowerCase().includes('spicy') && (
                            <select
                              value={draftOptChillies}
                              onChange={(e) => setDraftOptChillies(Number(e.target.value))}
                              className="sm:col-span-3 px-2 py-1.5 rounded-lg bg-white border border-stone-300 text-xs text-stone-900"
                            >
                              <option value={0}>0 Chillies</option>
                              <option value={1}>1 Chilli (Mild)</option>
                              <option value={2}>2 Chillies (Medium)</option>
                              <option value={3}>3 Chillies (Spicy)</option>
                              <option value={4}>4 Chillies (Extra)</option>
                            </select>
                          )}
                        </div>

                        <div className="flex justify-end gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => {
                              setAddingOptionForGroup(null);
                              setDraftOptName('');
                              setDraftOptPrice('0');
                              setDraftOptChillies(0);
                            }}
                            className="px-2.5 py-1 text-xs text-stone-600 hover:text-stone-900 cursor-pointer"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={() => handleAddOption(group.id)}
                            disabled={!draftOptName.trim()}
                            className="px-3 py-1 rounded-lg bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-stone-950 font-bold text-xs cursor-pointer"
                          >
                            Add Choice
                          </button>
                        </div>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setAddingOptionForGroup(group.id);
                          setDraftOptName('');
                          setDraftOptPrice('0');
                          setDraftOptChillies(0);
                        }}
                        className="w-full py-2 border border-dashed border-stone-300 rounded-xl text-stone-600 hover:border-amber-500 hover:text-amber-700 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add Option to this Group</span>
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Modal: Add New Customization Group */}
      {showAddGroupModal && (
        <div className="fixed inset-0 z-50 bg-stone-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full border border-stone-200 shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200">
            <div className="p-5 border-b border-stone-200 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="w-5 h-5 text-amber-600" />
                <h3 className="text-base font-bold text-stone-900">
                  New Customization Group
                </h3>
              </div>
              <button
                onClick={() => setShowAddGroupModal(false)}
                className="p-1 rounded-lg text-stone-400 hover:text-stone-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAddGroup} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">
                  Group Name
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Sugar Level, Spicy Level, Extra Add-ons"
                  value={newGroupName}
                  onChange={(e) => setNewGroupName(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl bg-stone-50 border border-stone-200 text-sm text-stone-900 focus:outline-none focus:border-amber-500"
                  autoFocus
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">
                  Selection Type
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setNewGroupType('single')}
                    className={`p-2.5 rounded-xl border text-xs font-semibold text-left cursor-pointer transition-colors ${
                      newGroupType === 'single'
                        ? 'border-amber-500 bg-amber-50 text-amber-950'
                        : 'border-stone-200 bg-stone-50 text-stone-600 hover:bg-stone-100'
                    }`}
                  >
                    <span className="font-bold block">Single Select</span>
                    <span className="text-[10px] text-stone-500">
                      Pick 1 option (e.g. Spicy level, Size)
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setNewGroupType('multiple')}
                    className={`p-2.5 rounded-xl border text-xs font-semibold text-left cursor-pointer transition-colors ${
                      newGroupType === 'multiple'
                        ? 'border-amber-500 bg-amber-50 text-amber-950'
                        : 'border-stone-200 bg-stone-50 text-stone-600 hover:bg-stone-100'
                    }`}
                  >
                    <span className="font-bold block">Multi Select</span>
                    <span className="text-[10px] text-stone-500">
                      Check multiple (e.g. Extra Cheese, Egg)
                    </span>
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between p-3 rounded-xl bg-stone-50 border border-stone-200">
                <div>
                  <span className="text-xs font-bold text-stone-900 block">
                    Required Selection
                  </span>
                  <span className="text-[11px] text-stone-500">
                    Customer must make a choice before adding to cart
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setNewGroupRequired(!newGroupRequired)}
                  className={`w-11 h-6 rounded-full transition-colors relative cursor-pointer ${
                    newGroupRequired ? 'bg-amber-500' : 'bg-stone-300'
                  }`}
                >
                  <span
                    className={`w-4 h-4 rounded-full bg-white absolute top-1 transition-transform ${
                      newGroupRequired ? 'right-1' : 'left-1'
                    }`}
                  />
                </button>
              </div>

              {newGroupType === 'multiple' && (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-stone-700 mb-1">
                      Min Choices
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={newGroupMin}
                      onChange={(e) => setNewGroupMin(Number(e.target.value))}
                      className="w-full px-3 py-1.5 rounded-xl bg-stone-50 border border-stone-200 text-xs text-stone-900"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-stone-700 mb-1">
                      Max Choices
                    </label>
                    <input
                      type="number"
                      min="1"
                      value={newGroupMax}
                      onChange={(e) => setNewGroupMax(Number(e.target.value))}
                      className="w-full px-3 py-1.5 rounded-xl bg-stone-50 border border-stone-200 text-xs text-stone-900"
                    />
                  </div>
                </div>
              )}

              <div className="pt-2 flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowAddGroupModal(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-stone-600 hover:text-stone-900 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-stone-950 font-bold text-xs cursor-pointer shadow-xs"
                >
                  Create Group
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
