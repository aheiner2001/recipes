import React, { useState } from 'react';
import { Recipe } from '../types/recipe';
import {
  X,
  Upload,
  Link as LinkIcon,
  BookOpen,
  Image as ImageIcon,
  Plus,
  Trash2,
  Sparkles,
  Loader2,
  Check
} from 'lucide-react';
import { uploadRecipePhoto } from '../services/imageService';
import { createRecipe, updateRecipe } from '../services/recipeService';

interface RecipeModalProps {
  recipe?: Recipe | null;
  onClose: () => void;
  onSaved: () => void;
}

export const RecipeModal: React.FC<RecipeModalProps> = ({
  recipe,
  onClose,
  onSaved,
}) => {
  const isEditing = !!recipe;

  // Form State
  const [activeTab, setActiveTab] = useState<'manual' | 'url' | 'photo'>(
    recipe?.sourceType === 'url' ? 'url' : 'manual'
  );

  const [title, setTitle] = useState(recipe?.title || '');
  const [subtitle, setSubtitle] = useState(recipe?.subtitle || '');
  const [category, setCategory] = useState<Recipe['category']>(recipe?.category || 'Dinners');
  const [prepTime, setPrepTime] = useState(recipe?.prepTime || '');
  const [cookTime, setCookTime] = useState(recipe?.cookTime || '');
  const [servings, setServings] = useState(recipe?.servings || '');
  const [storyNote, setStoryNote] = useState(recipe?.storyNote || '');
  const [contributorName, setContributorName] = useState(recipe?.contributorName || 'Mom & Dad');
  const [imageUrl, setImageUrl] = useState(recipe?.imageUrl || '');
  const [sourceUrl, setSourceUrl] = useState(recipe?.sourceUrl || '');

  // Ingredients and Instructions as arrays
  const [ingredients, setIngredients] = useState<string[]>(
    recipe?.ingredients?.length ? recipe.ingredients : ['']
  );
  const [instructions, setInstructions] = useState<string[]>(
    recipe?.instructions?.length ? recipe.instructions : ['']
  );

  // Quick bulk text paste mode for older adults
  const [bulkIngredientsMode, setBulkIngredientsMode] = useState(false);
  const [bulkIngredientsText, setBulkIngredientsText] = useState(
    recipe?.ingredients?.join('\n') || ''
  );

  const [bulkInstructionsMode, setBulkInstructionsMode] = useState(false);
  const [bulkInstructionsText, setBulkInstructionsText] = useState(
    recipe?.instructions?.join('\n') || ''
  );

  // URL import status
  const [importUrl, setImportUrl] = useState('');
  const [isImporting, setIsImporting] = useState(false);
  const [importStatus, setImportStatus] = useState<string | null>(null);

  // Image upload status
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Handlers for dynamic ingredients
  const handleAddIngredient = () => {
    setIngredients([...ingredients, '']);
  };

  const handleUpdateIngredient = (index: number, val: string) => {
    const updated = [...ingredients];
    updated[index] = val;
    setIngredients(updated);
  };

  const handleRemoveIngredient = (index: number) => {
    if (ingredients.length === 1) {
      setIngredients(['']);
      return;
    }
    setIngredients(ingredients.filter((_, i) => i !== index));
  };

  // Handlers for dynamic instructions
  const handleAddInstruction = () => {
    setInstructions([...instructions, '']);
  };

  const handleUpdateInstruction = (index: number, val: string) => {
    const updated = [...instructions];
    updated[index] = val;
    setInstructions(updated);
  };

  const handleRemoveInstruction = (index: number) => {
    if (instructions.length === 1) {
      setInstructions(['']);
      return;
    }
    setInstructions(instructions.filter((_, i) => i !== index));
  };

  // Handle Photo Upload (file picker or camera capture)
  const handlePhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setIsUploadingImage(true);
      setError(null);
      const url = await uploadRecipePhoto(file);
      setImageUrl(url);
    } catch (err: any) {
      console.error(err);
      setError('Could not process photo. Please try a different image.');
    } finally {
      setIsUploadingImage(false);
    }
  };

  // Import recipe from website URL
  const handleFetchWebsiteRecipe = async () => {
    if (!importUrl.trim()) return;
    setIsImporting(true);
    setImportStatus('Looking up recipe details...');
    setError(null);

    try {
      // Use AllOrigins CORS proxy to fetch HTML and extract Schema.org/Recipe
      const proxyUrl = `https://api.allorigins.win/get?url=${encodeURIComponent(importUrl.trim())}`;
      const res = await fetch(proxyUrl);
      const data = await res.json();

      if (!data.contents) {
        throw new Error('No page content returned from proxy');
      }

      const parser = new DOMParser();
      const doc = parser.parseFromString(data.contents, 'text/html');

      // 1. Check for JSON-LD schema.org/Recipe
      let extracted: any = null;
      const scripts = doc.querySelectorAll('script[type="application/ld+json"]');
      for (let i = 0; i < scripts.length; i++) {
        try {
          const json = JSON.parse(scripts[i].textContent || '{}');
          const findRecipe = (node: any): any => {
            if (!node || typeof node !== 'object') return null;
            if (Array.isArray(node)) {
              for (const item of node) {
                const found = findRecipe(item);
                if (found) return found;
              }
              return null;
            }
            if (node['@type'] === 'Recipe' || (Array.isArray(node['@type']) && node['@type'].includes('Recipe'))) {
              return node;
            }
            if (node['@graph'] && Array.isArray(node['@graph'])) {
              for (const item of node['@graph']) {
                const found = findRecipe(item);
                if (found) return found;
              }
            }
            return null;
          };
          const found = findRecipe(json);
          if (found) {
            extracted = found;
            break;
          }
        } catch {
          // continue
        }
      }

      if (extracted) {
        if (extracted.name && !title) setTitle(extracted.name);
        if (extracted.description && !subtitle) setSubtitle(extracted.description);
        
        // Image
        if (extracted.image) {
          if (typeof extracted.image === 'string') {
            setImageUrl(extracted.image);
          } else if (Array.isArray(extracted.image) && extracted.image[0]) {
            setImageUrl(typeof extracted.image[0] === 'string' ? extracted.image[0] : extracted.image[0].url || '');
          } else if (extracted.image.url) {
            setImageUrl(extracted.image.url);
          }
        }

        // Ingredients
        if (Array.isArray(extracted.recipeIngredient) && extracted.recipeIngredient.length > 0) {
          setIngredients(extracted.recipeIngredient.map((ing: any) => String(ing)));
          setBulkIngredientsText(extracted.recipeIngredient.join('\n'));
        }

        // Instructions
        if (extracted.recipeInstructions) {
          const steps: string[] = [];
          const parseInstructions = (instr: any) => {
            if (typeof instr === 'string') {
              steps.push(instr);
            } else if (Array.isArray(instr)) {
              instr.forEach(parseInstructions);
            } else if (instr && typeof instr === 'object') {
              if (instr.text) steps.push(instr.text);
              else if (instr.name) steps.push(instr.name);
              else if (instr.itemListElement) parseInstructions(instr.itemListElement);
            }
          };
          parseInstructions(extracted.recipeInstructions);
          if (steps.length > 0) {
            setInstructions(steps);
            setBulkInstructionsText(steps.join('\n'));
          }
        }

        // Times
        if (extracted.prepTime) setPrepTime(extracted.prepTime.replace(/^PT/, '').toLowerCase());
        if (extracted.cookTime) setCookTime(extracted.cookTime.replace(/^PT/, '').toLowerCase());
        if (extracted.recipeYield) setServings(String(extracted.recipeYield));

        setSourceUrl(importUrl.trim());
        setImportStatus('Recipe imported successfully! Review and adjust below.');
      } else {
        // Fallback to OpenGraph meta tags
        const ogTitle = doc.querySelector('meta[property="og:title"]')?.getAttribute('content');
        const ogDesc = doc.querySelector('meta[property="og:description"]')?.getAttribute('content');
        const ogImage = doc.querySelector('meta[property="og:image"]')?.getAttribute('content');

        if (ogTitle) setTitle(ogTitle);
        if (ogDesc) setSubtitle(ogDesc);
        if (ogImage) setImageUrl(ogImage);
        setSourceUrl(importUrl.trim());
        setImportStatus('Imported page title & preview image. You can type in the ingredients and steps.');
      }
    } catch (e: any) {
      console.warn('Import error:', e);
      setImportStatus('Could not automatically parse that link, but you can paste the website address below to link to it directly!');
      setSourceUrl(importUrl.trim());
    } finally {
      setIsImporting(false);
    }
  };

  // Save handler
  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Please give your recipe a name!');
      return;
    }

    // Process ingredients list
    let finalIngredients = bulkIngredientsMode
      ? bulkIngredientsText.split('\n').map(s => s.trim()).filter(Boolean)
      : ingredients.map(s => s.trim()).filter(Boolean);

    if (finalIngredients.length === 0) {
      finalIngredients = ['As desired'];
    }

    // Process instructions list
    let finalInstructions = bulkInstructionsMode
      ? bulkInstructionsText.split('\n').map(s => s.trim()).filter(Boolean)
      : instructions.map(s => s.trim()).filter(Boolean);

    if (finalInstructions.length === 0) {
      finalInstructions = ['Follow your favorite method or taste as you go!'];
    }

    setIsSaving(true);
    setError(null);

    try {
      const recipeData = {
        title: title.trim(),
        subtitle: subtitle.trim(),
        category,
        prepTime: prepTime.trim(),
        cookTime: cookTime.trim(),
        servings: servings.trim(),
        storyNote: storyNote.trim(),
        contributorName: contributorName.trim() || 'The Goodmans',
        sourceType: activeTab === 'url' || sourceUrl ? ('url' as const) : ('manual' as const),
        sourceUrl: sourceUrl.trim(),
        imageUrl: imageUrl.trim(),
        ingredients: finalIngredients,
        instructions: finalInstructions,
      };

      if (isEditing && recipe?.id) {
        await updateRecipe(recipe.id, recipeData);
      } else {
        await createRecipe(recipeData);
      }

      onSaved();
      onClose();
    } catch (err: any) {
      console.error(err);
      setError('Could not save recipe. Please check your internet connection.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-warmgray-900/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 animate-fadeIn">
      <div className="bg-cream-50 w-full max-w-3xl rounded-3xl shadow-lift border border-warmgray-200/80 overflow-hidden my-auto max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="bg-gradient-to-r from-cream-100 via-cream-50 to-cream-100 px-6 py-5 border-b border-warmgray-200/70 flex items-center justify-between sticky top-0 z-10">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-2xl bg-terracotta-100 border border-terracotta-300 flex items-center justify-center text-terracotta-600 font-bold text-xl shadow-soft">
              📖
            </div>
            <div>
              <h2 className="text-xl sm:text-2xl font-serif font-bold text-warmgray-900">
                {isEditing ? 'Edit Recipe' : 'Add New Family Recipe'}
              </h2>
              <p className="text-xs sm:text-sm text-warmgray-500">
                Keep the Goodman family tradition alive with photos, stories & memories
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-10 h-10 rounded-full flex items-center justify-center text-warmgray-400 hover:text-warmgray-700 hover:bg-warmgray-200/50 transition-smooth"
            aria-label="Close"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        {/* Mode Selector Tabs (Manual, Link Website, Snap/Upload Photo) */}
        {!isEditing && (
          <div className="px-6 pt-4 pb-2 bg-cream-50 border-b border-warmgray-200/50 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('manual')}
              className={`flex items-center space-x-2 px-4 py-2.5 rounded-xl font-medium text-sm transition-smooth ${
                activeTab === 'manual'
                  ? 'bg-terracotta-500 text-white shadow-soft'
                  : 'bg-warmgray-100 text-warmgray-700 hover:bg-warmgray-200/70'
              }`}
            >
              <BookOpen className="w-4 h-4" />
              <span>Write from Scratch</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('url')}
              className={`flex items-center space-x-2 px-4 py-2.5 rounded-xl font-medium text-sm transition-smooth ${
                activeTab === 'url'
                  ? 'bg-terracotta-500 text-white shadow-soft'
                  : 'bg-warmgray-100 text-warmgray-700 hover:bg-warmgray-200/70'
              }`}
            >
              <LinkIcon className="w-4 h-4" />
              <span>Import from Website Link</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('photo')}
              className={`flex items-center space-x-2 px-4 py-2.5 rounded-xl font-medium text-sm transition-smooth ${
                activeTab === 'photo'
                  ? 'bg-terracotta-500 text-white shadow-soft'
                  : 'bg-warmgray-100 text-warmgray-700 hover:bg-warmgray-200/70'
              }`}
            >
              <ImageIcon className="w-4 h-4" />
              <span>Add from Photo / Note</span>
            </button>
          </div>
        )}

        {/* Content Body */}
        <div className="p-6 overflow-y-auto space-y-6 flex-1">
          {error && (
            <div className="p-4 rounded-2xl bg-berry-50 border border-berry-200 text-berry-700 text-sm flex items-center space-x-2">
              <span>⚠️</span>
              <span>{error}</span>
            </div>
          )}

          {/* Website Link Importer Box */}
          {activeTab === 'url' && (
            <div className="p-5 rounded-2xl bg-terracotta-50/70 border border-terracotta-200/80 space-y-3">
              <div className="flex items-center space-x-2 text-terracotta-700 font-semibold text-sm">
                <Sparkles className="w-4 h-4" />
                <span>Link a Recipe from Any Website</span>
              </div>
              <p className="text-xs text-warmgray-600">
                Paste the web address of your favorite recipe (e.g. from AllRecipes, NYT Cooking, or food blogs). We'll try to extract the ingredients and photo automatically!
              </p>
              <div className="flex gap-2">
                <input
                  type="url"
                  placeholder="https://www.allrecipes.com/recipe/..."
                  value={importUrl}
                  onChange={(e) => setImportUrl(e.target.value)}
                  className="flex-1 px-4 py-2.5 rounded-xl bg-white border border-warmgray-300 focus:outline-none focus:ring-2 focus:ring-terracotta-400 text-sm"
                />
                <button
                  type="button"
                  onClick={handleFetchWebsiteRecipe}
                  disabled={isImporting || !importUrl.trim()}
                  className="px-5 py-2.5 rounded-xl bg-terracotta-500 hover:bg-terracotta-600 active:scale-95 text-white font-medium text-sm flex items-center space-x-2 transition-smooth disabled:opacity-50"
                >
                  {isImporting ? <Loader2 className="w-4 h-4 animate-spin" /> : <LinkIcon className="w-4 h-4" />}
                  <span>{isImporting ? 'Importing...' : 'Fetch'}</span>
                </button>
              </div>
              {importStatus && (
                <div className="text-xs font-medium text-terracotta-800 bg-terracotta-100/60 p-2.5 rounded-lg border border-terracotta-200">
                  {importStatus}
                </div>
              )}
            </div>
          )}

          {/* Form */}
          <form id="recipe-form" onSubmit={handleSave} className="space-y-6">
            {/* Title & Subtitle */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="md:col-span-2 space-y-1.5">
                <label className="block text-xs font-bold uppercase tracking-wider text-warmgray-700">
                  Recipe Title <span className="text-terracotta-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Mom's Famous Sunday Pot Roast"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl bg-white border border-warmgray-300 focus:outline-none focus:ring-2 focus:ring-terracotta-400 font-serif text-lg text-warmgray-900 shadow-soft"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold uppercase tracking-wider text-warmgray-700">
                  Category
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as Recipe['category'])}
                  className="w-full px-4 py-3 rounded-xl bg-white border border-warmgray-300 focus:outline-none focus:ring-2 focus:ring-terracotta-400 font-medium text-warmgray-800 shadow-soft"
                >
                  <option value="Dinners">🥘 Dinners</option>
                  <option value="Family Favorites">⭐ Family Favorites</option>
                  <option value="Baking & Desserts">🥖 Baking & Desserts</option>
                  <option value="Soups & Salads">🥗 Soups & Salads</option>
                  <option value="Breakfast">🥞 Breakfast</option>
                  <option value="Other">🍴 Other</option>
                </select>
              </div>
            </div>

            {/* Subtitle / Description */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold uppercase tracking-wider text-warmgray-700">
                Short Description or Tagline
              </label>
              <input
                type="text"
                placeholder="e.g. Tender carrots and potatoes with slow-cooked shredded chuck roast"
                value={subtitle}
                onChange={(e) => setSubtitle(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl bg-white border border-warmgray-300 focus:outline-none focus:ring-2 focus:ring-terracotta-400 text-sm text-warmgray-800"
              />
            </div>

            {/* Photo / Camera Section */}
            <div className="p-5 rounded-2xl bg-cream-100/90 border border-warmgray-200/90 space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold uppercase tracking-wider text-warmgray-700 flex items-center space-x-1.5">
                  <ImageIcon className="w-4 h-4 text-terracotta-500" />
                  <span>Recipe Photo / Handwritten Note</span>
                </label>
                {imageUrl && (
                  <button
                    type="button"
                    onClick={() => setImageUrl('')}
                    className="text-xs text-berry-600 hover:text-berry-700 font-medium flex items-center space-x-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Remove Photo</span>
                  </button>
                )}
              </div>

              {imageUrl ? (
                <div className="relative rounded-2xl overflow-hidden border border-warmgray-200 shadow-soft aspect-video max-h-56 bg-warmgray-100 flex items-center justify-center">
                  <img
                    src={imageUrl}
                    alt={title || 'Recipe preview'}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute bottom-2 right-2 px-3 py-1 bg-warmgray-900/70 text-white rounded-lg text-xs backdrop-blur-sm">
                    Photo attached
                  </div>
                </div>
              ) : (
                <div className="border-2 border-dashed border-warmgray-300 hover:border-terracotta-400 rounded-2xl p-6 text-center bg-white/60 transition-smooth">
                  {isUploadingImage ? (
                    <div className="flex flex-col items-center space-y-2 py-4">
                      <Loader2 className="w-8 h-8 text-terracotta-500 animate-spin" />
                      <p className="text-sm font-medium text-warmgray-600">Processing photo for the cookbook...</p>
                    </div>
                  ) : (
                    <label className="cursor-pointer flex flex-col items-center space-y-2">
                      <div className="w-12 h-12 rounded-2xl bg-terracotta-100 text-terracotta-600 flex items-center justify-center shadow-soft">
                        <Upload className="w-6 h-6" />
                      </div>
                      <span className="text-sm font-semibold text-warmgray-800">
                        Upload a photo of the dish or a picture of your recipe card
                      </span>
                      <span className="text-xs text-warmgray-500">
                        Supports phone photos, camera uploads, or recipe notes (JPG, PNG)
                      </span>
                      <input
                        type="file"
                        accept="image/*"
                        capture="environment"
                        onChange={handlePhotoSelect}
                        className="hidden"
                      />
                    </label>
                  )}
                </div>
              )}

              {/* Or paste direct image URL */}
              <div className="flex items-center space-x-2 pt-1">
                <span className="text-xs text-warmgray-500">Or paste image web link:</span>
                <input
                  type="url"
                  placeholder="https://..."
                  value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                  className="flex-1 px-3 py-1.5 rounded-lg bg-white border border-warmgray-300 text-xs text-warmgray-700 focus:outline-none focus:ring-1 focus:ring-terracotta-400"
                />
              </div>
            </div>

            {/* Cooking Meta (Prep, Cook, Servings, Family Contributor) */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label className="block text-xs font-medium text-warmgray-600 mb-1">
                  ⏱️ Prep Time
                </label>
                <input
                  type="text"
                  placeholder="e.g. 15 min"
                  value={prepTime}
                  onChange={(e) => setPrepTime(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-warmgray-300 text-sm focus:outline-none focus:ring-2 focus:ring-terracotta-400"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-warmgray-600 mb-1">
                  🍳 Cook Time
                </label>
                <input
                  type="text"
                  placeholder="e.g. 45 min"
                  value={cookTime}
                  onChange={(e) => setCookTime(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-warmgray-300 text-sm focus:outline-none focus:ring-2 focus:ring-terracotta-400"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-warmgray-600 mb-1">
                  🍽️ Servings
                </label>
                <input
                  type="text"
                  placeholder="e.g. 6 servings"
                  value={servings}
                  onChange={(e) => setServings(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-warmgray-300 text-sm focus:outline-none focus:ring-2 focus:ring-terracotta-400"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-warmgray-600 mb-1">
                  ❤️ Contributor
                </label>
                <input
                  type="text"
                  placeholder="e.g. Mom, Grandma, etc."
                  value={contributorName}
                  onChange={(e) => setContributorName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-warmgray-300 text-sm focus:outline-none focus:ring-2 focus:ring-terracotta-400"
                />
              </div>
            </div>

            {/* Story / Family Note */}
            <div className="space-y-1.5 p-4 rounded-2xl bg-amber-50/70 border border-amber-200/70">
              <label className="block text-xs font-bold uppercase tracking-wider text-amber-900 flex items-center space-x-1.5">
                <span>💛 Family Story or Memory Note</span>
              </label>
              <textarea
                rows={2}
                placeholder="Where does this recipe come from? Special memories, holiday tips, or secret tricks..."
                value={storyNote}
                onChange={(e) => setStoryNote(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-white border border-amber-200 focus:outline-none focus:ring-2 focus:ring-amber-400 text-sm text-warmgray-800"
              />
            </div>

            {/* Source Website URL if applicable */}
            {(activeTab === 'url' || sourceUrl) && (
              <div className="space-y-1.5">
                <label className="block text-xs font-bold uppercase tracking-wider text-warmgray-700">
                  Original Website Link
                </label>
                <input
                  type="url"
                  placeholder="https://..."
                  value={sourceUrl}
                  onChange={(e) => setSourceUrl(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl bg-white border border-warmgray-300 text-sm focus:outline-none focus:ring-2 focus:ring-terracotta-400"
                />
              </div>
            )}

            {/* Ingredients Section */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-sm font-bold uppercase tracking-wider text-warmgray-800 flex items-center space-x-2">
                  <span>🥕 Ingredients</span>
                  <span className="text-xs font-normal text-warmgray-500">
                    ({ingredients.filter(Boolean).length} items)
                  </span>
                </label>
                <button
                  type="button"
                  onClick={() => {
                    if (!bulkIngredientsMode) {
                      setBulkIngredientsText(ingredients.filter(Boolean).join('\n'));
                    } else {
                      const lines = bulkIngredientsText.split('\n').filter(Boolean);
                      setIngredients(lines.length ? lines : ['']);
                    }
                    setBulkIngredientsMode(!bulkIngredientsMode);
                  }}
                  className="text-xs text-terracotta-600 hover:text-terracotta-700 font-semibold"
                >
                  {bulkIngredientsMode ? 'Switch to Step-by-Step lines' : '📝 Paste entire list at once'}
                </button>
              </div>

              {bulkIngredientsMode ? (
                <div className="space-y-1.5">
                  <textarea
                    rows={6}
                    placeholder="2 cups flour&#10;1 cup sugar&#10;1 tsp vanilla&#10;..."
                    value={bulkIngredientsText}
                    onChange={(e) => setBulkIngredientsText(e.target.value)}
                    className="w-full p-4 rounded-2xl bg-white border border-warmgray-300 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-terracotta-400 leading-relaxed"
                  />
                  <p className="text-xs text-warmgray-500">Enter each ingredient on a new line.</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {ingredients.map((ing, idx) => (
                    <div key={idx} className="flex items-center space-x-2">
                      <span className="text-xs font-bold text-warmgray-400 w-5 text-right">
                        {idx + 1}.
                      </span>
                      <input
                        type="text"
                        placeholder="e.g. 2 cups all-purpose flour"
                        value={ing}
                        onChange={(e) => handleUpdateIngredient(idx, e.target.value)}
                        className="flex-1 px-4 py-2.5 rounded-xl bg-white border border-warmgray-300 text-sm focus:outline-none focus:ring-2 focus:ring-terracotta-400"
                      />
                      <button
                        type="button"
                        onClick={() => handleRemoveIngredient(idx)}
                        className="p-2 text-warmgray-400 hover:text-berry-600 rounded-lg transition-smooth"
                        title="Remove ingredient"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={handleAddIngredient}
                    className="flex items-center space-x-1.5 px-4 py-2 text-xs font-semibold text-terracotta-600 hover:text-terracotta-700 bg-terracotta-50 hover:bg-terracotta-100 rounded-xl transition-smooth"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Add Another Ingredient</span>
                  </button>
                </div>
              )}
            </div>

            {/* Instructions Section */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-sm font-bold uppercase tracking-wider text-warmgray-800 flex items-center space-x-2">
                  <span>🥣 Instructions & Directions</span>
                  <span className="text-xs font-normal text-warmgray-500">
                    ({instructions.filter(Boolean).length} steps)
                  </span>
                </label>
                <button
                  type="button"
                  onClick={() => {
                    if (!bulkInstructionsMode) {
                      setBulkInstructionsText(instructions.filter(Boolean).join('\n'));
                    } else {
                      const lines = bulkInstructionsText.split('\n').filter(Boolean);
                      setInstructions(lines.length ? lines : ['']);
                    }
                    setBulkInstructionsMode(!bulkInstructionsMode);
                  }}
                  className="text-xs text-terracotta-600 hover:text-terracotta-700 font-semibold"
                >
                  {bulkInstructionsMode ? 'Switch to Step-by-Step lines' : '📝 Paste entire recipe text at once'}
                </button>
              </div>

              {bulkInstructionsMode ? (
                <div className="space-y-1.5">
                  <textarea
                    rows={7}
                    placeholder="Step 1: Preheat oven to 350°F...&#10;Step 2: Mix wet ingredients...&#10;Step 3: Bake for 40 minutes..."
                    value={bulkInstructionsText}
                    onChange={(e) => setBulkInstructionsText(e.target.value)}
                    className="w-full p-4 rounded-2xl bg-white border border-warmgray-300 text-sm focus:outline-none focus:ring-2 focus:ring-terracotta-400 leading-relaxed"
                  />
                  <p className="text-xs text-warmgray-500">Enter each step on a new line.</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {instructions.map((step, idx) => (
                    <div key={idx} className="flex items-start space-x-2">
                      <span className="text-xs font-bold text-warmgray-500 bg-cream-200 rounded-lg w-6 h-6 flex items-center justify-center shrink-0 mt-2">
                        {idx + 1}
                      </span>
                      <textarea
                        rows={2}
                        placeholder={`Describe step ${idx + 1}...`}
                        value={step}
                        onChange={(e) => handleUpdateInstruction(idx, e.target.value)}
                        className="flex-1 px-4 py-2.5 rounded-xl bg-white border border-warmgray-300 text-sm focus:outline-none focus:ring-2 focus:ring-terracotta-400"
                      />
                      <button
                        type="button"
                        onClick={() => handleRemoveInstruction(idx)}
                        className="p-2 text-warmgray-400 hover:text-berry-600 rounded-lg transition-smooth mt-1"
                        title="Remove step"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={handleAddInstruction}
                    className="flex items-center space-x-1.5 px-4 py-2 text-xs font-semibold text-terracotta-600 hover:text-terracotta-700 bg-terracotta-50 hover:bg-terracotta-100 rounded-xl transition-smooth"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Add Another Step</span>
                  </button>
                </div>
              )}
            </div>
          </form>
        </div>

        {/* Footer actions */}
        <div className="bg-cream-100 px-6 py-4 border-t border-warmgray-200/80 flex items-center justify-between sticky bottom-0 z-10">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 rounded-xl border border-warmgray-300 bg-white hover:bg-warmgray-50 text-warmgray-700 font-medium text-sm transition-smooth"
          >
            Cancel
          </button>

          <button
            type="submit"
            form="recipe-form"
            disabled={isSaving}
            className="px-6 py-2.5 rounded-xl bg-terracotta-500 hover:bg-terracotta-600 active:scale-95 text-white font-semibold text-sm flex items-center space-x-2 shadow-soft hover:shadow-card transition-smooth disabled:opacity-50"
          >
            {isSaving ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Saving to Cookbook...</span>
              </>
            ) : (
              <>
                <Check className="w-4 h-4" />
                <span>{isEditing ? 'Save Changes' : 'Add to Cookbook'}</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
