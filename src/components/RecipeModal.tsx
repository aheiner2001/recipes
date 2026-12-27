import React, { useState, useEffect, useRef } from 'react';
import { Recipe } from '../types/recipe';
import {
 X,
 Upload,
 Link as LinkIcon,
 BookOpen,
 Image as ImageIcon,
 Plus,
 Trash2,
 Loader2,
 Check,
 ExternalLink,
 Globe,
 Sparkles,
 Copy
} from 'lucide-react';
import { uploadRecipePhoto } from '../services/imageService';
import { createRecipe, updateRecipe, getSavedAuthorNames, saveAuthorName, FOOD_EMOJIS } from '../services/recipeService';
import { aiRecipeExtractor, normalizeAiRecipe, AiExtractedRecipe } from '../services/aiRecipeService';
import { fetchLinkPreview, parseUrlFallback, LinkPreviewData } from '../services/linkPreviewService';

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
 const savingRef = useRef(false);
 const aiRequestRef = useRef(false);
 const photoUploadRef = useRef(false);
 const previewRequestRef = useRef(0);
 const requestedLinkRef = useRef(recipe?.sourceUrl ? parseUrlFallback(recipe.sourceUrl).url : '');
 const titleEditedRef = useRef(false);
 const closeModal = () => { if (!savingRef.current) onClose(); };

 useEffect(() => {
   const previous = document.body.style.overflow;
   document.body.style.overflow = 'hidden';
   return () => { document.body.style.overflow = previous; };
 }, []);

 useEffect(() => {
 const handleKeyDown = (e: KeyboardEvent) => {
 if (e.key === 'Escape' && !savingRef.current) onClose();
 };
 window.addEventListener('keydown', handleKeyDown);
 return () => window.removeEventListener('keydown', handleKeyDown);
 }, [onClose]);

 // Active tab: manual writing, link bookmark, write with AI, or quick photo
 const [activeTab, setActiveTab] = useState<'manual' | 'url' | 'ai' | 'photo'>(
 recipe?.sourceType === 'url' ? 'url' : recipe?.sourceType === 'photo_note' ? 'photo' : 'manual'
 );

 // Write with AI state
 const [aiRawText, setAiRawText] = useState('');
 const [aiImageFile, setAiImageFile] = useState<File | null>(null);
 const [isGeneratingAi, setIsGeneratingAi] = useState(false);
 const [isRetryingAi, setIsRetryingAi] = useState(false);
 const [showManualAi, setShowManualAi] = useState(false);
 const [aiJsonInput, setAiJsonInput] = useState('');
 const [aiCopied, setAiCopied] = useState(false);
 const [aiFilledNotice, setAiFilledNotice] = useState(false);

 const applyAiRecipeData = (data: AiExtractedRecipe) => {
 if (data.title) setTitle(data.title);
 titleEditedRef.current = false;
 if (data.subtitle) setSubtitle(String(data.subtitle));
 if (data.category) setCategory(data.category);
 if (data.prepTime) setPrepTime(String(data.prepTime));
 if (data.cookTime) setCookTime(String(data.cookTime));
 if (data.servings) setServings(String(data.servings));
 if (data.storyNote) setStoryNote(String(data.storyNote));
 if (Array.isArray(data.ingredients) && data.ingredients.length > 0) {
 setIngredients(data.ingredients);
 setBulkIngredientsText(data.ingredients.join('\n'));
 }
 if (Array.isArray(data.instructions) && data.instructions.length > 0) {
 setInstructions(data.instructions);
 setBulkInstructionsText(data.instructions.join('\n'));
 }
 };

 const handleGenerateWithAi = async () => {
 if (aiRequestRef.current || savingRef.current) return;
 if (!aiRawText.trim() && !aiImageFile) {
 setError('Upload a recipe photo or paste recipe notes first.');
 return;
 }
 aiRequestRef.current = true;
 setIsGeneratingAi(true);
 setIsRetryingAi(false);
 setError(null);
 try {
 const data = await aiRecipeExtractor.extractFromInput({
 text: aiRawText,
 imageFile: aiImageFile,
 onRetry: () => setIsRetryingAi(true),
 });
 applyAiRecipeData(data);
 setAiRawText('');
 setAiImageFile(null);
 setAiFilledNotice(true);
 setActiveTab('manual');
 } catch (err: any) {
 const msg = err?.message || 'Could not extract recipe with AI.';
 setError(`${msg} Try the Manual AI option below (copy the prompt into ChatGPT/Claude/Gemini and paste the response back).`);
 setShowManualAi(true);
 } finally {
 aiRequestRef.current = false;
 setIsGeneratingAi(false);
 setIsRetryingAi(false);
 }
 };

 const AI_RECIPE_PROMPT = `Read this recipe (from the attached photo or text) and return ONLY valid JSON in this exact format (no extra commentary):
{
  "title": "Recipe Name",
  "subtitle": "Short 1-sentence description",
  "category": "Dinners",
  "prepTime": "15 mins",
  "cookTime": "30 mins",
  "servings": "4",
  "storyNote": "Any personal note or source",
  "ingredients": ["1 cup flour", "2 eggs"],
  "instructions": ["Preheat oven to 350F.", "Mix ingredients and bake."]
}
Valid categories: "Dinners", "Baking & Desserts", "Soups & Salads", "Breakfast", "Family Favorites", "Other".`;

 const handleCopyAiPrompt = async () => {
 await navigator.clipboard.writeText(AI_RECIPE_PROMPT);
 setAiCopied(true);
 setTimeout(() => setAiCopied(false), 2000);
 };

 const handleParseAiJson = () => {
 if (aiRequestRef.current || savingRef.current) return;
 setError(null);
 try {
 const cleaned = aiJsonInput
 .trim()
 .replace(/^```(?:json)?\s*/i, '')
 .replace(/\s*```$/, '')
 .trim();
 const data = normalizeAiRecipe(JSON.parse(cleaned));
 applyAiRecipeData(data);
 setAiJsonInput('');
 setAiFilledNotice(true);
 setActiveTab('manual');
 } catch {
 setError('Could not read that JSON. Make sure you copied the full response from the AI.');
 }
 };

 // Link only mode state
 const [websiteLink, setWebsiteLink] = useState(recipe?.sourceUrl || '');
 const [linkPreview, setLinkPreview] = useState<LinkPreviewData | null>(
 recipe?.sourceUrl
 ? {
 title: recipe.title,
 description: recipe.subtitle || '',
 imageUrl: recipe.imageUrl,
 siteName: parseUrlFallback(recipe.sourceUrl).siteName,
 url: recipe.sourceUrl,
 }
 : null
 );
 const [isLoadingPreview, setIsLoadingPreview] = useState(false);

 // Form Fields
 const [title, setTitle] = useState(recipe?.title || '');
 const [subtitle, setSubtitle] = useState(recipe?.subtitle || '');
 const [category, setCategory] = useState<Recipe['category']>(recipe?.category || 'Dinners');
 const [prepTime, setPrepTime] = useState(recipe?.prepTime || '');
 const [cookTime, setCookTime] = useState(recipe?.cookTime || '');
 const [servings, setServings] = useState(recipe?.servings || '');
 const [storyNote, setStoryNote] = useState(recipe?.storyNote || '');
 const [savedAuthors] = useState(getSavedAuthorNames);
 // A blank or anonymous existing recipe should remain blank until the editor
 // explicitly chooses the contributor, not silently adopt this device's name.
 const [contributorName, setContributorName] = useState(
   recipe ? (recipe.contributorName === 'Anonymous' ? '' : recipe.contributorName || '') : savedAuthors[0] || ''
 );
 const [imageUrl, setImageUrl] = useState(recipe?.imageUrl || '');
 const [emoji, setEmoji] = useState(recipe?.emoji || '');

 // Ingredients and Instructions
 const [ingredients, setIngredients] = useState<string[]>(
 recipe?.ingredients?.length ? recipe.ingredients : ['']
 );
 const [instructions, setInstructions] = useState<string[]>(
 recipe?.instructions?.length ? recipe.instructions : ['']
 );

 // Quick bulk text mode
 const [bulkIngredientsMode, setBulkIngredientsMode] = useState(false);
 const [bulkIngredientsText, setBulkIngredientsText] = useState(
 recipe?.ingredients?.join('\n') || ''
 );

 const [bulkInstructionsMode, setBulkInstructionsMode] = useState(false);
 const [bulkInstructionsText, setBulkInstructionsText] = useState(
 recipe?.instructions?.join('\n') || ''
 );

 // Image upload & save status
 const [isUploadingImage, setIsUploadingImage] = useState(false);
 const [isSaving, setIsSaving] = useState(false);
 const [error, setError] = useState<string | null>(null);

 // Ignore duplicate paste/blur requests and stale responses from previous URLs.
 const handleLinkInputBlur = async (val: string) => {
   const raw = val.trim();
   if (!raw) return;
   const instant = parseUrlFallback(raw);
   let url: URL;
   try {
     url = new URL(instant.url);
     if (!['http:', 'https:'].includes(url.protocol) || !url.hostname) return;
   } catch { return; }
   if (requestedLinkRef.current === instant.url) return;

   requestedLinkRef.current = instant.url;
   const request = ++previewRequestRef.current;
   setLinkPreview(instant);
   if (!titleEditedRef.current) setTitle(instant.title);
   setSubtitle(instant.description);
   setImageUrl('');
   setIsLoadingPreview(true);

   try {
     const rich = await fetchLinkPreview(raw);
     if (request !== previewRequestRef.current) return;
     setLinkPreview(rich);
     if (rich.title && !titleEditedRef.current) setTitle(rich.title);
     if (rich.description) setSubtitle(rich.description);
     if (rich.imageUrl) setImageUrl(rich.imageUrl);
   } catch {
     // The instant preview is still available.
   } finally {
     if (request === previewRequestRef.current) setIsLoadingPreview(false);
   }
 };

 const handleWebsiteLinkChange = (value: string) => {
   setWebsiteLink(value);
   if (parseUrlFallback(value).url !== requestedLinkRef.current) {
     // Invalidate an in-flight lookup as soon as the address changes.
     previewRequestRef.current++;
     requestedLinkRef.current = '';
     setLinkPreview(null);
     setIsLoadingPreview(false);
     if (!titleEditedRef.current) setTitle('');
     setSubtitle('');
     setImageUrl('');
   }
 };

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

 // Handle Photo Upload
 const handlePhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
 const file = e.target.files?.[0];
 if (!file || photoUploadRef.current || savingRef.current) return;
 photoUploadRef.current = true;

 try {
 setIsUploadingImage(true);
 setError(null);
 const url = await uploadRecipePhoto(file);
 setImageUrl(url);
 } catch (err: any) {
 console.error(err);
 setError('Could not process photo. Please try a different image.');
 } finally {
 photoUploadRef.current = false;
 setIsUploadingImage(false);
 }
 };

 // All creation modes share exactly the same attribution and save guard.
 const handleSave = async (e: React.FormEvent) => {
   e.preventDefault();
   if (savingRef.current || photoUploadRef.current || aiRequestRef.current || activeTab === 'ai') return;

   let link: LinkPreviewData | undefined;
   let finalTitle = title.trim();
   if (activeTab === 'url') {
     if (!websiteLink.trim()) {
       setError('Please paste a recipe website address.');
       return;
     }
     const fallback = parseUrlFallback(websiteLink);
     try {
       const parsedUrl = new URL(fallback.url);
       if (!['http:', 'https:'].includes(parsedUrl.protocol)) throw new Error('Invalid protocol');
     } catch {
       setError('Please enter a valid website address.');
       return;
     }
     link = linkPreview?.url === fallback.url ? linkPreview : fallback;
     finalTitle = finalTitle || link.title;
   }
   if (!finalTitle) {
     setError('Please enter a recipe title.');
     return;
   }
   if (activeTab === 'photo' && !imageUrl.trim()) {
     setError('Please upload a photo of the recipe.');
     return;
   }

   const attribution = contributorName.trim();
   const common = {
     title: finalTitle,
     subtitle: subtitle.trim() || link?.description || '',
     category,
     imageUrl: imageUrl.trim() || link?.imageUrl || '',
     emoji,
     storyNote: storyNote.trim(),
     contributorName: attribution || 'Anonymous',
     prepTime: prepTime.trim(),
     cookTime: cookTime.trim(),
     servings: servings.trim(),
   };
   const manualIngredients = (bulkIngredientsMode ? bulkIngredientsText.split('\n') : ingredients).map((s) => s.trim()).filter(Boolean);
   const manualInstructions = (bulkInstructionsMode ? bulkInstructionsText.split('\n') : instructions).map((s) => s.trim()).filter(Boolean);
   const recipeData: Omit<Recipe, 'id' | 'createdAt' | 'updatedAt'> =
     activeTab === 'photo' ? {
       ...common, sourceType: 'photo_note', sourceUrl: recipe?.sourceType === 'photo_note' ? recipe.sourceUrl || '' : '',
       ingredients: recipe?.sourceType === 'photo_note' ? recipe.ingredients : ['See recipe card photo above.'],
       instructions: recipe?.sourceType === 'photo_note' ? recipe.instructions : ['Follow the steps on the uploaded recipe card photo.'],
     } : link ? {
       ...common, sourceType: 'url', sourceUrl: link.url,
       ingredients: recipe?.sourceType === 'url' ? recipe.ingredients : ['Visit link to view full ingredients and measurements.'],
       instructions: recipe?.sourceType === 'url' ? recipe.instructions : ['Click the link button to open the full recipe on the original website.'],
     } : {
       ...common, sourceType: 'manual', sourceUrl: recipe?.sourceType === 'manual' ? recipe.sourceUrl || '' : '',
       ingredients: manualIngredients.length ? manualIngredients : ['As desired'],
       instructions: manualInstructions.length ? manualInstructions : ['Follow your favorite method or taste as you go!'],
     };

   savingRef.current = true;
   previewRequestRef.current++;
   setIsLoadingPreview(false);
   setIsSaving(true);
   setError(null);
   try {
     if (isEditing && recipe?.id) {
       await updateRecipe(recipe.id, recipeData);
     } else {
       await createRecipe(recipeData);
     }
     if (attribution && attribution.toLowerCase() !== 'anonymous') saveAuthorName(attribution);
     onSaved();
     onClose();
   } catch (error) {
     console.error('Could not save recipe:', error);
     setError('Could not save recipe. Please check your internet connection and try again.');
   } finally {
     savingRef.current = false;
     setIsSaving(false);
   }
 };

 const changeTab = (next: typeof activeTab) => {
   if (savingRef.current || aiRequestRef.current || photoUploadRef.current) return;
   if (activeTab === 'url' && next !== 'url') {
     previewRequestRef.current++;
     setIsLoadingPreview(false);
   }
   setActiveTab(next);
   setError(null);
 };

 const renderContributorField = () => (
   <div className="space-y-1.5">
     <label htmlFor="recipe-contributor" className="block text-xs font-bold uppercase tracking-wider text-[#07263c]">
       Added by (optional)
     </label>
     <input
       id="recipe-contributor"
       type="text"
       placeholder="Your name (e.g. Aaron)"
       value={contributorName}
       onChange={(e) => setContributorName(e.target.value)}
       className="w-full px-4 py-2.5 rounded-xl bg-white border border-[#d6d7d8] focus:outline-none focus:ring-2 focus:ring-[#07263c] text-sm text-[#07263c]"
     />
     {savedAuthors.length > 0 && (
       <div className="flex flex-wrap gap-1.5 pt-1">
         {savedAuthors.map((name) => (
           <button key={name} type="button" aria-pressed={contributorName === name}
             onClick={() => setContributorName(name)}
             className={`px-3 py-1.5 min-h-9 text-xs font-medium rounded-xl border transition-colors ${contributorName === name ? 'bg-[#07263c] text-white border-[#07263c]' : 'bg-white text-[#07263c] border-[#07263c]/40 hover:border-[#07263c]'}`}>
             {name}
           </button>
         ))}
       </div>
     )}
   </div>
 );

 const renderCategoryField = () => (
   <div className="space-y-1.5">
     <label htmlFor="recipe-category" className="block text-xs font-bold uppercase tracking-wider text-[#07263c]">Category</label>
     <select id="recipe-category" value={category} onChange={(e) => setCategory(e.target.value as Recipe['category'])}
       className="w-full px-4 py-2.5 rounded-xl bg-white border border-[#07263c] focus:outline-none focus:ring-2 focus:ring-[#07263c] font-medium text-[#07263c] text-sm">
       <option value="Dinners">🥘 Dinners</option>
       <option value="Family Favorites">⭐ Family Favorites</option>
       <option value="Baking & Desserts">🥖 Baking & Desserts</option>
       <option value="Soups & Salads">🥗 Soups & Salads</option>
       <option value="Breakfast">🥞 Breakfast</option>
       <option value="Other">🍴 Other</option>
     </select>
   </div>
 );

 return (
 <div className="fixed inset-0 z-50 overflow-y-auto overscroll-contain bg-[#07263c]/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 animate-fadeIn">
 <div role="dialog" aria-modal="true" aria-labelledby="recipe-editor-title" className="bg-[#ffffff] w-full max-w-3xl rounded-xl border border-[#07263c] overflow-hidden my-auto max-h-[94dvh] flex flex-col">
 {/* Header */}
 <div className="bg-gradient-to-r from-[#ffffff] via-[#ffffff] to-[#f8fafb] px-4 sm:px-6 py-3 sm:py-5 border-b border-[#07263c] flex shrink-0 items-center justify-between sticky top-0 z-10">
 <div className="flex items-center space-x-3">
 <div className="w-10 h-10 rounded-xl bg-[#07263c]/20 border border-[#07263c] flex items-center justify-center text-[#07263c] font-bold text-xl ">
 {activeTab === 'url' ? '🔗' : '📖'}
 </div>
 <div>
 <h2 id="recipe-editor-title" className="text-xl sm:text-2xl font-serif font-bold text-[#07263c]">
 {isEditing
 ? 'Edit Recipe'
 : activeTab === 'url'
 ? 'Link a Recipe from Website'
 : 'Add New Family Recipe'}
 </h2>
 <p className="text-xs sm:text-sm text-[#07263c]/70">
 {activeTab === 'url'
 ? 'Paste any link to bookmark it in the Goodman Cookbook with an instant preview'
 : 'Keep family traditions alive with photos, stories & kitchen tips'}
 </p>
 </div>
 </div>
 <button
 onClick={closeModal}
 disabled={isSaving}
 className="w-11 h-11 shrink-0 rounded-full flex items-center justify-center text-[#07263c]/50 hover:text-[#07263c] hover:bg-[#07263c]/20/50 transition-smooth"
 aria-label="Close"
 >
 <X className="w-6 h-6" />
 </button>
 </div>

 {/* Mode Selector Tabs */}
 {!isEditing && (
 <div className="px-3 sm:px-6 pt-3 pb-2 bg-[#ffffff] border-b border-[#07263c]/50 grid grid-cols-2 sm:flex sm:flex-wrap gap-2 shrink-0">
 <button
 type="button"
 onClick={() => changeTab('manual')}
 disabled={isSaving || isGeneratingAi || isUploadingImage}
 aria-pressed={activeTab === 'manual'}
 className={`flex items-center justify-center gap-1.5 px-2 sm:px-4 min-h-11 py-2 rounded-xl font-medium text-xs sm:text-sm transition-colors disabled:opacity-50 ${
 activeTab === 'manual'
 ? 'bg-[#07263c] text-white '
 : 'bg-[#ffffff] text-[#07263c] hover:bg-[#07263c]/20/70'
 }`}
 >
 <BookOpen className="w-4 h-4" />
 <span>Write from Scratch</span>
 </button>

 <button
 type="button"
 onClick={() => changeTab('url')}
 disabled={isSaving || isGeneratingAi || isUploadingImage}
 aria-pressed={activeTab === 'url'}
 className={`flex items-center justify-center gap-1.5 px-2 sm:px-4 min-h-11 py-2 rounded-xl font-medium text-xs sm:text-sm transition-colors disabled:opacity-50 ${
 activeTab === 'url'
 ? 'bg-[#07263c] text-white '
 : 'bg-[#ffffff] text-[#07263c] hover:bg-[#07263c]/20/70'
 }`}
 >
 <LinkIcon className="w-4 h-4" />
 <span>Link from Website</span>
 </button>

 <button
 type="button"
 onClick={() => changeTab('ai')}
 disabled={isSaving || isGeneratingAi || isUploadingImage}
 aria-pressed={activeTab === 'ai'}
 className={`flex items-center justify-center gap-1.5 px-2 sm:px-4 min-h-11 py-2 rounded-xl font-medium text-xs sm:text-sm transition-colors disabled:opacity-50 ${
 activeTab === 'ai'
 ? 'bg-[#1b4332] text-white'
 : 'bg-[#ffffff] text-[#1b4332] hover:bg-[#1b4332]/10'
 }`}
 >
 <Sparkles className="w-4 h-4" />
 <span>Write with AI</span>
 </button>

 <button
 type="button"
 onClick={() => changeTab('photo')}
 disabled={isSaving || isGeneratingAi || isUploadingImage}
 aria-pressed={activeTab === 'photo'}
 className={`flex items-center justify-center gap-1.5 px-2 sm:px-4 min-h-11 py-2 rounded-xl font-medium text-xs sm:text-sm transition-colors disabled:opacity-50 ${
 activeTab === 'photo'
 ? 'bg-[#07263c] text-white'
 : 'bg-[#ffffff] text-[#07263c] hover:bg-[#07263c]/20/70'
 }`}
 >
 <ImageIcon className="w-4 h-4" />
 <span>Quick Photo</span>
 </button>
 </div>
 )}

 {/* Modal Body */}
 <div className="p-4 sm:p-6 overflow-y-auto overscroll-contain space-y-5 flex-1 min-h-0">
 {aiFilledNotice && activeTab === 'manual' && (
 <div className="p-4 rounded-xl bg-[#1b4332]/10 border border-[#1b4332]/40 text-[#1b4332] text-sm font-medium flex items-center justify-between gap-2">
 <span>✨ <strong>Filled in by AI!</strong> Review the recipe below and click <strong>Add to Cookbook</strong> to save.</span>
 <button type="button" onClick={() => setAiFilledNotice(false)} className="text-xs font-bold hover:underline shrink-0">
 Dismiss
 </button>
 </div>
 )}
 {error && (
 <div role="alert" className="p-4 rounded-xl bg-[#f8fafb] border border-[#07263c] text-[#07263c] text-sm flex items-center space-x-2">
 <span>⚠️</span>
 <span>{error}</span>
 </div>
 )}

 {/* TAB 3: WRITE WITH AI */}
 {activeTab === 'ai' ? (
 <div className="space-y-4">
 {renderContributorField()}
 <div className="px-4 py-2.5 rounded-xl bg-[#c85a3a]/10 border border-[#c85a3a]/30 text-xs font-semibold text-[#c85a3a] flex items-center gap-2">
 <span>⚠️</span>
 <span>Work in Progress: This AI feature is still being tested and may occasionally miss details.</span>
 </div>
 <div className="p-4 rounded-xl bg-[#f9f6f0] border border-[#d6d7d8] space-y-3">
 <p className="text-xs font-bold uppercase tracking-wider text-[#1b4332]">
 Upload a Recipe Photo or Paste Notes
 </p>
 <p className="text-sm text-[#07263c]/80">
 Snap a photo of a recipe card or paste messy text—AI will fill out the recipe form automatically.
 </p>
 <p className="text-xs text-[#07263c]/60 italic">
 Note: AI extraction isn't always 100% accurate (especially with handwriting or blurry photos)—always double-check the recipe before saving.
 </p>

 <label className="cursor-pointer flex items-center justify-center gap-2 px-4 py-3 rounded-xl border-2 border-dashed border-[#d6d7d8] hover:border-[#1b4332] bg-white text-sm font-semibold text-[#07263c] transition-smooth">
 <Upload className="w-4 h-4 text-[#1b4332]" />
 <span>{aiImageFile ? `Selected: ${aiImageFile.name}` : 'Choose a recipe photo (optional)'}</span>
 <input
 type="file"
 accept="image/*"
 onChange={(e) => setAiImageFile(e.target.files?.[0] || null)}
 disabled={isGeneratingAi}
 className="hidden"
 />
 </label>

 <textarea
 rows={4}
 value={aiRawText}
 disabled={isGeneratingAi}
 aria-label="Recipe notes for AI"
 onChange={(e) => setAiRawText(e.target.value)}
 placeholder="...or paste messy recipe text / notes here"
 className="w-full px-3 py-2.5 rounded-xl bg-white border border-[#d6d7d8] focus:outline-none focus:border-[#1b4332] text-sm text-[#07263c]"
 />

 <button
 type="button"
 onClick={handleGenerateWithAi}
 disabled={isGeneratingAi || (!aiRawText.trim() && !aiImageFile)}
 className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#1b4332] hover:bg-[#133124] disabled:opacity-50 text-white text-sm font-semibold transition-smooth"
 >
 {isGeneratingAi ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
 <span>{isRetryingAi ? 'Retrying AI once...' : isGeneratingAi ? 'Reading Recipe...' : 'Generate Recipe with AI'}</span>
 </button>
 <p className="text-xs text-[#07263c]/70">
 Not working or out of free uses? Use the <strong>Manual AI</strong> option below instead.
 </p>
 </div>

 <details
 open={showManualAi}
 onToggle={(e) => setShowManualAi((e.target as HTMLDetailsElement).open)}
 className="p-4 rounded-xl bg-[#f8fafb] border border-[#d6d7d8]"
 >
 <summary className="cursor-pointer text-xs font-bold uppercase tracking-wider text-[#07263c]">
 Manual AI Option (Use ChatGPT / Claude / Gemini)
 </summary>
 <div className="mt-3 space-y-3">
 <ol className="text-xs text-[#07263c]/80 space-y-1 list-decimal list-inside">
 <li>Click <strong>Copy AI Prompt</strong> below.</li>
 <li>Open any AI chat (ChatGPT, Claude, Gemini), upload your recipe photo or paste your text, and paste the prompt.</li>
 <li>Copy the AI&apos;s JSON response and paste it into the box below, then click <strong>Fill Recipe Form</strong>.</li>
 </ol>
 <button
 type="button"
 onClick={handleCopyAiPrompt}
 className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#07263c] text-white text-xs font-semibold"
 >
 {aiCopied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
 <span>{aiCopied ? 'Prompt Copied!' : 'Copy AI Prompt'}</span>
 </button>
 <textarea
 rows={4}
 value={aiJsonInput}
 disabled={isGeneratingAi}
 aria-label="AI recipe JSON"
 onChange={(e) => setAiJsonInput(e.target.value)}
 placeholder="Paste JSON response from ChatGPT / Claude / Gemini here..."
 className="w-full px-3 py-2 rounded-xl bg-white border border-[#d6d7d8] text-xs font-mono text-[#07263c]"
 />
 <button
 type="button"
 onClick={handleParseAiJson}
 disabled={isGeneratingAi || !aiJsonInput.trim()}
 className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#c85a3a] disabled:opacity-50 text-white text-xs font-semibold"
 >
 <Sparkles className="w-3.5 h-3.5" />
 <span>Fill Recipe Form</span>
 </button>
 </div>
 </details>
 </div>
 ) : activeTab === 'photo' ? (
 <form id="recipe-form" onSubmit={handleSave} className="space-y-5">
 <div className="space-y-1.5">
 <label htmlFor="photo-recipe-title" className="block text-xs font-bold uppercase tracking-wider text-[#07263c]">
 Recipe Title *
 </label>
 <input
 id="photo-recipe-title"
 type="text"
 required
 placeholder="e.g. Grandma's Sugar Cookies"
 value={title}
 onChange={(e) => setTitle(e.target.value)}
 className="w-full px-4 py-2.5 rounded-xl bg-white border border-[#d6d7d8] focus:outline-none focus:border-[#07263c] text-sm text-[#07263c]"
 />
 </div>
 <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
 {renderContributorField()}
 {renderCategoryField()}
 </div>

 <div className="space-y-1.5">
 <label className="block text-xs font-bold uppercase tracking-wider text-[#07263c]">
 Upload Photo of Recipe Card *
 </label>
 <div className="border-2 border-dashed border-[#d6d7d8] hover:border-[#07263c] rounded-xl p-6 text-center bg-[#f9f6f0] transition-smooth">
 {imageUrl ? (
 <div className="space-y-3">
 <img src={imageUrl} alt="Recipe card" className="max-h-56 mx-auto rounded-xl border border-[#d6d7d8]" />
 <button
 type="button"
 onClick={() => setImageUrl('')}
 className="text-xs font-semibold text-[#c85a3a] hover:underline"
 >
 Choose a different photo
 </button>
 </div>
 ) : (
 <label className="cursor-pointer flex flex-col items-center space-y-2">
 <Upload className="w-8 h-8 text-[#07263c]/60" />
 <span className="text-sm font-semibold text-[#07263c]">
 {isUploadingImage ? 'Uploading photo...' : 'Click to upload or take a photo'}
 </span>
 <input
 type="file"
 accept="image/*"
 disabled={isUploadingImage || isSaving}
 onChange={handlePhotoSelect}
 className="hidden"
 />
 </label>
 )}
 </div>
 </div>
 <div className="space-y-1.5">
   <label htmlFor="photo-recipe-note" className="block text-xs font-bold uppercase tracking-wider">Optional family note</label>
   <textarea id="photo-recipe-note" rows={2} value={storyNote} onChange={(e) => setStoryNote(e.target.value)} className="w-full px-3 py-2.5 rounded-xl border border-[#07263c] text-sm" />
 </div>
 </form>
 ) : activeTab === 'url' ? (
 <form id="recipe-form" onSubmit={handleSave} className="space-y-6">
 <div className="p-5 rounded-xl bg-[#07263c]/15/70 border border-[#07263c] space-y-3">
 <label className="block text-sm font-bold text-[#07263c] flex items-center space-x-2">
 <Globe className="w-4 h-4 text-[#07263c]" />
 <span>Website Address (URL)</span>
 </label>
 <p className="text-xs text-[#07263c]/80 leading-relaxed">
 Paste the link to the recipe you found online. Anyone who clicks it will be taken right to the website!
 </p>
 <div className="relative">
 <input
 type="url"
 aria-label="Recipe website address"
 required
 autoFocus
 placeholder="https://www.allrecipes.com/recipe/... or any food blog"
 value={websiteLink}
 onChange={(e) => handleWebsiteLinkChange(e.target.value)}
 onBlur={(e) => handleLinkInputBlur(e.target.value)}
 onPaste={(e) => {
 const pasted = e.clipboardData.getData('text').trim();
 if (/^https?:\/\/\S+$/i.test(pasted)) {
   e.preventDefault();
   handleWebsiteLinkChange(pasted);
   void handleLinkInputBlur(pasted);
 }
 }}
 className="w-full px-4 py-3 rounded-xl bg-white border border-[#07263c] focus:outline-none focus:ring-2 focus:ring-[#07263c] text-sm text-[#07263c]"
 />
 {isLoadingPreview && (
 <div className="flex items-center gap-1.5 text-xs mt-2 text-[#07263c] font-medium">
 <Loader2 className="w-4 h-4 animate-spin" />
 <span>Loading preview...</span>
 </div>
 )}
 </div>
 </div>

 <div className="space-y-1.5">
   <label htmlFor="link-recipe-title" className="block text-xs font-bold uppercase tracking-wider">Recipe title</label>
   <input id="link-recipe-title" type="text" value={title}
     onChange={(e) => { titleEditedRef.current = true; setTitle(e.target.value); }}
     placeholder="Recipe title" className="w-full px-4 py-2.5 rounded-xl border border-[#07263c] text-sm" />
 </div>
 <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
   {renderContributorField()}
   {renderCategoryField()}
 </div>

 {/* Embedded Site Preview Card */}
 {linkPreview && (
 <div className="space-y-2">
 <span className="text-xs font-bold uppercase tracking-wider text-[#07263c]/70">
 Embedded Link Preview
 </span>
 <a
 href={linkPreview.url}
 target="_blank"
 rel="noopener noreferrer"
 className="group block rounded-xl border border-[#07263c] bg-white p-4 hover: transition-smooth overflow-hidden"
 >
 <div className="flex flex-col sm:flex-row gap-4 items-start">
 {linkPreview.imageUrl ? (
 <div className="w-full sm:w-44 h-32 rounded-xl overflow-hidden bg-[#becfd7]/30 shrink-0">
 <img
 src={linkPreview.imageUrl}
 alt={linkPreview.title}
 className="w-full h-full object-cover group-hover:scale-105 transition-smooth"
 />
 </div>
 ) : (
 <div className="w-full sm:w-36 h-28 rounded-xl bg-gradient-to-br from-[#ffffff] to-[#becfd7]/40 border border-[#07263c] flex flex-col items-center justify-center shrink-0">
 <Globe className="w-8 h-8 text-[#07263c] mb-1" />
 <span className="text-[11px] font-semibold text-[#07263c]">
 {linkPreview.siteName}
 </span>
 </div>
 )}

 <div className="flex-1 space-y-1.5">
 <div className="flex items-center space-x-1.5 text-xs font-semibold text-[#07263c]">
 <span>{linkPreview.siteName}</span>
 <span>•</span>
 <span className="flex items-center space-x-0.5 underline">
 <span>Open in new tab</span>
 <ExternalLink className="w-3 h-3" />
 </span>
 </div>
 <h4 className="font-serif font-bold text-lg text-[#07263c] group-hover:text-[#07263c] transition-smooth">
 {linkPreview.title}
 </h4>
 {linkPreview.description && (
 <p className="text-xs text-[#07263c]/80 line-clamp-2 leading-relaxed">
 {linkPreview.description}
 </p>
 )}
 </div>
 </div>
 </a>
 </div>
 )}

 {/* Food Icon / Emoji Picker (optional, great when no photo) */}
 <div className="space-y-1.5">
 <label className="block text-xs font-bold uppercase tracking-wider text-[#07263c]">
 Icon (optional if no photo)
 </label>
 <div className="flex flex-wrap gap-1.5">
 {FOOD_EMOJIS.map((em) => (
 <button
 key={em}
 type="button"
 onClick={() => setEmoji(emoji === em ? '' : em)}
 className={`w-9 h-9 rounded-xl border text-lg flex items-center justify-center transition-smooth ${
 emoji === em
 ? 'bg-[#07263c] border-[#07263c] scale-105'
 : 'bg-[#f9f6f0] border-[#d6d7d8] hover:border-[#07263c]'
 }`}
 >
 {em}
 </button>
 ))}
 </div>
 </div>

 {/* Family Story / Why We Love It */}
 <div className="space-y-1.5">
 <label className="block text-xs font-bold uppercase tracking-wider text-[#07263c]">
 Optional Family Note or Modification
 </label>
 <textarea
 rows={2}
 placeholder="e.g. Grandma makes this every Thanksgiving! We usually double the garlic..."
 value={storyNote}
 onChange={(e) => setStoryNote(e.target.value)}
 className="w-full px-3 py-2.5 rounded-xl bg-white border border-[#07263c] focus:outline-none focus:ring-2 focus:ring-[#07263c] text-sm text-[#07263c]"
 />
 </div>
 </form>
 ) : (
 /* TAB 2 & 3: MANUAL WRITING OR PHOTO ENTRY FORM */
 <form id="recipe-form" onSubmit={handleSave} className="space-y-6">
 {/* Title & Category */}
 <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
 <div className="md:col-span-2 space-y-1.5">
 <label htmlFor="manual-recipe-title" className="block text-xs font-bold uppercase tracking-wider text-[#07263c]">
 Recipe Title <span className="text-[#07263c]">*</span>
 </label>
 <input
 id="manual-recipe-title"
 type="text"
 required
 placeholder="e.g. Mom's Famous Sunday Pot Roast"
 value={title}
 onChange={(e) => setTitle(e.target.value)}
 className="w-full px-4 py-3 rounded-xl bg-white border border-[#07263c] focus:outline-none focus:ring-2 focus:ring-[#07263c] font-serif text-lg text-[#07263c] "
 />
 </div>

 {renderCategoryField()}
 </div>
 {renderContributorField()}

 {/* Subtitle / Description */}
 <div className="space-y-1.5">
 <label className="block text-xs font-bold uppercase tracking-wider text-[#07263c]">
 Short Description
 </label>
 <input
 type="text"
 placeholder="e.g. Tender carrots and potatoes with slow-cooked shredded chuck roast"
 value={subtitle}
 onChange={(e) => setSubtitle(e.target.value)}
 className="w-full px-4 py-2.5 rounded-xl bg-white border border-[#07263c] focus:outline-none focus:ring-2 focus:ring-[#07263c] text-sm text-[#07263c]"
 />
 </div>

 {/* Photo Section */}
 <div className="p-5 rounded-xl bg-[#f8fafb]/90 border border-[#07263c]/90 space-y-3">
 <div className="flex items-center justify-between">
 <label className="text-xs font-bold uppercase tracking-wider text-[#07263c] flex items-center space-x-1.5">
 <ImageIcon className="w-4 h-4 text-[#07263c]" />
 <span>Recipe Photo / Handwritten Card</span>
 </label>
 {imageUrl && (
 <button
 type="button"
 onClick={() => setImageUrl('')}
 className="text-xs text-[#07263c] hover:text-[#07263c] font-medium flex items-center space-x-1"
 >
 <Trash2 className="w-3.5 h-3.5" />
 <span>Remove Photo</span>
 </button>
 )}
 </div>

 {imageUrl ? (
 <div className="relative rounded-xl overflow-hidden border border-[#07263c] aspect-video max-h-56 bg-[#ffffff] flex items-center justify-center">
 <img
 src={imageUrl}
 alt={title || 'Recipe preview'}
 className="w-full h-full object-cover"
 />
 <div className="absolute bottom-2 right-2 px-3 py-1 bg-[#07263c]/80 text-white rounded-xl text-xs backdrop-blur-sm">
 Photo attached
 </div>
 </div>
 ) : (
 <div className="border-2 border-dashed border-[#07263c] hover:border-[#07263c] rounded-xl p-6 text-center bg-white/60 transition-smooth">
 {isUploadingImage ? (
 <div className="flex flex-col items-center space-y-2 py-4">
 <Loader2 className="w-8 h-8 text-[#07263c] animate-spin" />
 <p className="text-sm font-medium text-[#07263c]/80">
 Processing photo for the cookbook...
 </p>
 </div>
 ) : (
 <label className="cursor-pointer flex flex-col items-center space-y-2">
 <div className="w-12 h-12 rounded-xl bg-[#07263c]/20 text-[#07263c] flex items-center justify-center ">
 <Upload className="w-6 h-6" />
 </div>
 <span className="text-sm font-semibold text-[#07263c]">
 Upload a photo of the dish or recipe card
 </span>
 <span className="text-xs text-[#07263c]/70">
 Tap to take a photo on your phone or choose from your album
 </span>
 <input
 type="file"
 accept="image/*"
 capture="environment"
 disabled={isUploadingImage || isSaving}
 onChange={handlePhotoSelect}
 className="hidden"
 />
 </label>
 )}
 </div>
 )}
 </div>

 {/* Cooking times and servings */}
 <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
 <div>
 <label className="block text-xs font-medium text-[#07263c]/80 mb-1">
 ⏱️ Prep Time
 </label>
 <input
 type="text"
 placeholder="e.g. 15 min"
 value={prepTime}
 onChange={(e) => setPrepTime(e.target.value)}
 className="w-full px-3 py-2 rounded-xl bg-white border border-[#07263c] text-sm focus:outline-none focus:ring-2 focus:ring-[#07263c]"
 />
 </div>
 <div>
 <label className="block text-xs font-medium text-[#07263c]/80 mb-1">
 🍳 Cook Time
 </label>
 <input
 type="text"
 placeholder="e.g. 45 min"
 value={cookTime}
 onChange={(e) => setCookTime(e.target.value)}
 className="w-full px-3 py-2 rounded-xl bg-white border border-[#07263c] text-sm focus:outline-none focus:ring-2 focus:ring-[#07263c]"
 />
 </div>
 <div>
 <label className="block text-xs font-medium text-[#07263c]/80 mb-1">
 🍽️ Servings
 </label>
 <input
 type="text"
 placeholder="e.g. 6 servings"
 value={servings}
 onChange={(e) => setServings(e.target.value)}
 className="w-full px-3 py-2 rounded-xl bg-white border border-[#07263c] text-sm focus:outline-none focus:ring-2 focus:ring-[#07263c]"
 />
 </div>
 </div>

 {/* Family Story Note */}
 <div className="space-y-1.5 p-4 rounded-xl bg-[#becfd7]/30 border border-[#07263c]">
 <label className="block text-xs font-bold uppercase tracking-wider text-[#07263c] flex items-center space-x-1.5">
 <span>💛 Family Story or Memory Note</span>
 </label>
 <textarea
 rows={2}
 placeholder="Where does this recipe come from? Special memories, holiday tips, or secret tricks..."
 value={storyNote}
 onChange={(e) => setStoryNote(e.target.value)}
 className="w-full px-3 py-2.5 rounded-xl bg-white border border-[#07263c] focus:outline-none focus:ring-2 focus:ring-[#07263c] text-sm text-[#07263c]"
 />
 </div>

 {/* Ingredients Section */}
 <div className="space-y-3">
 <div className="flex items-center justify-between">
 <label className="text-sm font-bold uppercase tracking-wider text-[#07263c] flex items-center space-x-2">
 <span>🥕 Ingredients</span>
 <span className="text-xs font-normal text-[#07263c]/70">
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
 className="text-xs text-[#07263c] hover:text-[#07263c] font-semibold"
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
 className="w-full p-4 rounded-xl bg-white border border-[#07263c] text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#07263c] leading-relaxed"
 />
 <p className="text-xs text-[#07263c]/70">Enter each ingredient on a new line.</p>
 </div>
 ) : (
 <div className="space-y-2">
 {ingredients.map((ing, idx) => (
 <div key={idx} className="flex items-center space-x-2">
 <span className="text-xs font-bold text-[#07263c]/50 w-5 text-right">
 {idx + 1}.
 </span>
 <input
 type="text"
 placeholder="e.g. 2 cups all-purpose flour"
 value={ing}
 onChange={(e) => handleUpdateIngredient(idx, e.target.value)}
 className="flex-1 min-w-0 px-4 py-2.5 rounded-xl bg-white border border-[#07263c] text-sm focus:outline-none focus:ring-2 focus:ring-[#07263c]"
 />
 <button
 type="button"
 onClick={() => handleRemoveIngredient(idx)}
 className="p-2 text-[#07263c]/50 hover:text-[#07263c] rounded-xl transition-smooth"
 title="Remove ingredient"
 >
 <Trash2 className="w-4 h-4" />
 </button>
 </div>
 ))}
 <button
 type="button"
 onClick={handleAddIngredient}
 className="flex items-center space-x-1.5 px-4 py-2 text-xs font-semibold text-[#07263c] hover:text-[#07263c] bg-[#07263c]/15 hover:bg-[#07263c]/20 rounded-xl transition-smooth"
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
 <label className="text-sm font-bold uppercase tracking-wider text-[#07263c] flex items-center space-x-2">
 <span>🥣 Instructions & Directions</span>
 <span className="text-xs font-normal text-[#07263c]/70">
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
 className="text-xs text-[#07263c] hover:text-[#07263c] font-semibold"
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
 className="w-full p-4 rounded-xl bg-white border border-[#07263c] text-sm focus:outline-none focus:ring-2 focus:ring-[#07263c] leading-relaxed"
 />
 <p className="text-xs text-[#07263c]/70">Enter each step on a new line.</p>
 </div>
 ) : (
 <div className="space-y-2">
 {instructions.map((step, idx) => (
 <div key={idx} className="flex items-start space-x-2">
 <span className="text-xs font-bold text-[#07263c]/70 bg-[#becfd7]/30 rounded-xl w-6 h-6 flex items-center justify-center shrink-0 mt-2">
 {idx + 1}
 </span>
 <textarea
 rows={2}
 placeholder={`Describe step ${idx + 1}...`}
 value={step}
 onChange={(e) => handleUpdateInstruction(idx, e.target.value)}
 className="flex-1 min-w-0 px-4 py-2.5 rounded-xl bg-white border border-[#07263c] text-sm focus:outline-none focus:ring-2 focus:ring-[#07263c]"
 />
 <button
 type="button"
 onClick={() => handleRemoveInstruction(idx)}
 className="p-2 text-[#07263c]/50 hover:text-[#07263c] rounded-xl transition-smooth mt-1"
 title="Remove step"
 >
 <Trash2 className="w-4 h-4" />
 </button>
 </div>
 ))}
 <button
 type="button"
 onClick={handleAddInstruction}
 className="flex items-center space-x-1.5 px-4 py-2 text-xs font-semibold text-[#07263c] hover:text-[#07263c] bg-[#07263c]/15 hover:bg-[#07263c]/20 rounded-xl transition-smooth"
 >
 <Plus className="w-4 h-4" />
 <span>Add Another Step</span>
 </button>
 </div>
 )}
 </div>
 </form>
 )}
 </div>

 {/* Footer actions */}
 <div className="bg-[#f8fafb] px-4 sm:px-6 py-3 sm:py-4 border-t border-[#07263c] flex items-center justify-between gap-2 shrink-0 sticky bottom-0 z-10">
 <button
 type="button"
 onClick={closeModal}
 disabled={isSaving}
 className="px-5 py-2.5 rounded-xl border border-[#07263c] bg-white hover:bg-[#f8fafb] text-[#07263c] font-medium text-sm transition-smooth"
 >
 Cancel
 </button>

 {activeTab !== 'ai' && (
 <button
 type="submit"
 form="recipe-form"
 disabled={isSaving || isUploadingImage}
 className="px-3 sm:px-6 min-h-11 py-2.5 rounded-xl bg-[#07263c] hover:bg-[#0b3959] active:scale-95 text-white font-semibold text-sm flex items-center space-x-2 hover: transition-smooth disabled:opacity-50"
 >
 {isSaving ? (
 <>
 <Loader2 className="w-4 h-4 animate-spin" />
 <span>Saving to Cookbook...</span>
 </>
 ) : (
 <>
 <Check className="w-4 h-4" />
 <span>
 {isEditing
 ? 'Save Changes'
 : activeTab === 'url'
 ? 'Save Recipe Bookmark'
 : 'Add to Cookbook'}
 </span>
 </>
 )}
 </button>
 )}
 </div>
 </div>
 </div>
 );
};
