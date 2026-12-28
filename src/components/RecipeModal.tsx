import React, { useState, useEffect, useRef } from 'react';
import { Recipe } from '../types/recipe';
import { recipeContent, recipeLines } from '../services/recipeContent';
import { draftKey, readRecipeDraft, saveRecipeDraft, clearRecipeDraft, type RecipeDraft, type RecipeMode } from '../services/recipeDraft';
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
 onSaved: (saved: Recipe) => void;
 onViewSaved?: (saved: Recipe) => void;
 initialMode?: RecipeMode;
}

export const RecipeModal: React.FC<RecipeModalProps> = ({
 recipe,
 onClose,
 onSaved,
 onViewSaved,
 initialMode,
}) => {
 const isEditing = !!recipe;
 const storageKey = draftKey(recipe);
 const [restoredDraft] = useState(() => readRecipeDraft(storageKey));
 const [review, setReview] = useState<Omit<Recipe, 'id' | 'createdAt' | 'updatedAt'> | null>(null);
 const [savedRecipe, setSavedRecipe] = useState<Recipe | null>(null);
 const [cardConfirmed, setCardConfirmed] = useState(false);
 const [draftStatus, setDraftStatus] = useState<'full' | 'text' | 'none' | null>(restoredDraft ? (restoredDraft.photoOmitted ? 'text' : 'full') : null);
 const discardRef = useRef(false);
 const bodyRef = useRef<HTMLDivElement>(null);
 const scrollToTop = () => { if (bodyRef.current) bodyRef.current.scrollTop = 0; };
 const savingRef = useRef(false);
 const aiRequestRef = useRef(false);
 const photoUploadRef = useRef(false);
 const previewRequestRef = useRef(0);
 const requestedLinkRef = useRef(restoredDraft?.linkPreview?.url ?? (recipe?.sourceUrl ? parseUrlFallback(recipe.sourceUrl).url : ''));
 const titleEditedRef = useRef(!!(restoredDraft?.title || recipe?.title));
 const closeModal = () => {
   if (savingRef.current || aiRequestRef.current || photoUploadRef.current) return;
   if (!savedRecipe && draftStatus === 'none' && !window.confirm('Draft storage is unavailable. Close and lose these unsaved changes?')) return;
   onClose();
 };

 useEffect(() => {
   const previous = document.body.style.overflow;
   document.body.style.overflow = 'hidden';
   return () => { document.body.style.overflow = previous; };
 }, []);

 useEffect(() => {
 const handleKeyDown = (e: KeyboardEvent) => {
 if (e.key === 'Escape') closeModal();
 };
 window.addEventListener('keydown', handleKeyDown);
 return () => window.removeEventListener('keydown', handleKeyDown);
 }, [onClose, draftStatus, savedRecipe]);

 // Active tab: manual writing, link bookmark, write with AI, or quick photo
 const [activeTab, setActiveTab] = useState<RecipeMode>(
 initialMode ?? restoredDraft?.activeTab ?? (recipe?.sourceType === 'url' ? 'url' : recipe?.sourceType === 'photo_note' ? 'photo' : 'manual')
 );

 // Write with AI state
 const [aiRawText, setAiRawText] = useState(restoredDraft?.aiRawText ?? '');
 const [aiImageFile, setAiImageFile] = useState<File | null>(null);
 const [isGeneratingAi, setIsGeneratingAi] = useState(false);
 const [isRetryingAi, setIsRetryingAi] = useState(false);
 const [showManualAi, setShowManualAi] = useState(false);
 const [aiJsonInput, setAiJsonInput] = useState(restoredDraft?.aiJsonInput ?? '');
 const [aiCopied, setAiCopied] = useState(false);
 const [aiFilledNotice, setAiFilledNotice] = useState(restoredDraft?.aiFilledNotice ?? false);

 const applyAiRecipeData = (data: AiExtractedRecipe) => {
 if (data.title) setTitle(data.title);
 titleEditedRef.current = true;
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
 setAiImageFile(null);
 setAiFilledNotice(true);
 setActiveTab('manual');
 scrollToTop();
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
 setAiFilledNotice(true);
 setActiveTab('manual');
 scrollToTop();
 } catch {
 setError('Could not read that JSON. Make sure you copied the full response from the AI.');
 }
 };

 // Link only mode state
 const [websiteLink, setWebsiteLink] = useState(restoredDraft?.websiteLink ?? recipe?.sourceUrl ?? '');
 const [linkPreview, setLinkPreview] = useState<LinkPreviewData | null>(
 restoredDraft?.linkPreview ?? (recipe?.sourceUrl
 ? {
 title: recipe.title,
 description: recipe.subtitle || '',
 imageUrl: recipe.imageUrl,
 siteName: parseUrlFallback(recipe.sourceUrl).siteName,
 url: recipe.sourceUrl,
 }
 : null)
 );
 const [isLoadingPreview, setIsLoadingPreview] = useState(false);

 // Form Fields
 const [title, setTitle] = useState(restoredDraft?.title ?? recipe?.title ?? '');
 const [subtitle, setSubtitle] = useState(restoredDraft?.subtitle ?? recipe?.subtitle ?? '');
 const [category, setCategory] = useState<Recipe['category']>(restoredDraft?.category ?? recipe?.category ?? 'Dinners');
 const [prepTime, setPrepTime] = useState(restoredDraft?.prepTime ?? recipe?.prepTime ?? '');
 const [cookTime, setCookTime] = useState(restoredDraft?.cookTime ?? recipe?.cookTime ?? '');
 const [servings, setServings] = useState(restoredDraft?.servings ?? recipe?.servings ?? '');
 const [storyNote, setStoryNote] = useState(restoredDraft?.storyNote ?? recipe?.storyNote ?? '');
 const [savedAuthors] = useState(getSavedAuthorNames);
 // A blank or anonymous existing recipe should remain blank until the editor
 // explicitly chooses the contributor, not silently adopt this device's name.
 const [contributorName, setContributorName] = useState(
   restoredDraft?.contributorName ?? (recipe ? (recipe.contributorName === 'Anonymous' ? '' : recipe.contributorName || '') : savedAuthors[0] || '')
 );
 const [imageUrl, setImageUrl] = useState(restoredDraft?.photoOmitted ? recipe?.imageUrl || '' : restoredDraft?.imageUrl ?? recipe?.imageUrl ?? '');
 const [recipeCardImageUrl, setRecipeCardImageUrl] = useState(restoredDraft?.photoOmitted ? recipe?.recipeCardImageUrl || '' : restoredDraft?.recipeCardImageUrl ?? recipe?.recipeCardImageUrl ?? '');
 const [uploadTarget, setUploadTarget] = useState<'meal' | 'card' | null>(null);
 const [emoji, setEmoji] = useState(restoredDraft?.emoji ?? recipe?.emoji ?? '');

 // Ingredients and Instructions
 const [ingredients, setIngredients] = useState<string[]>(
 (restoredDraft?.ingredients ?? recipeLines(recipe?.ingredients)).length ? (restoredDraft?.ingredients ?? recipeLines(recipe?.ingredients)) : ['']
 );
 const [instructions, setInstructions] = useState<string[]>(
 (restoredDraft?.instructions ?? recipeLines(recipe?.instructions)).length ? (restoredDraft?.instructions ?? recipeLines(recipe?.instructions)) : ['']
 );

 // Quick bulk text mode
 const [bulkIngredientsMode, setBulkIngredientsMode] = useState(false);
 const [bulkIngredientsText, setBulkIngredientsText] = useState(
 ingredients.join('\n')
 );

 const [bulkInstructionsMode, setBulkInstructionsMode] = useState(false);
 const [bulkInstructionsText, setBulkInstructionsText] = useState(
 instructions.join('\n')
 );

 // Image upload & save status
 const [isUploadingImage, setIsUploadingImage] = useState(false);
 const [isSaving, setIsSaving] = useState(false);
 const [error, setError] = useState<string | null>(null);

 const writtenIngredients = recipeLines(bulkIngredientsMode ? bulkIngredientsText.split('\n') : ingredients);
 const writtenInstructions = recipeLines(bulkInstructionsMode ? bulkInstructionsText.split('\n') : instructions);
 const hasWrittenText = writtenIngredients.length > 0 || writtenInstructions.length > 0;
 const draft: RecipeDraft = {
   baseUpdatedAt: recipe?.updatedAt, activeTab, title, subtitle, category, prepTime, cookTime, servings,
   storyNote, contributorName, imageUrl, recipeCardImageUrl, emoji, websiteLink,
   ingredients: bulkIngredientsMode ? bulkIngredientsText.split('\n') : ingredients,
   instructions: bulkInstructionsMode ? bulkInstructionsText.split('\n') : instructions,
   aiRawText, aiJsonInput, aiFilledNotice, linkPreview,
 };
 const draftFingerprint = JSON.stringify(draft);
 const lastDraft = useRef(draftFingerprint);
 useEffect(() => {
   if (discardRef.current || savedRecipe || savingRef.current || lastDraft.current === draftFingerprint) return;
   lastDraft.current = draftFingerprint;
   setDraftStatus(saveRecipeDraft(storageKey, draft));
 }, [draftFingerprint, savedRecipe, storageKey]);

 const discardDraft = () => {
   if (savingRef.current || photoUploadRef.current || aiRequestRef.current) return;
   if (!window.confirm('Discard this unsaved draft? The cookbook will not be changed.')) return;
   discardRef.current = true;
   clearRecipeDraft(storageKey);
   onClose();
 };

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
   setIsLoadingPreview(true);

   try {
     const rich = await fetchLinkPreview(raw);
     if (request !== previewRequestRef.current) return;
     setLinkPreview(rich);
     if (rich.title && !titleEditedRef.current) setTitle(rich.title);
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
 const handlePhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>, target: 'meal' | 'card') => {
 const file = e.target.files?.[0];
 e.target.value = '';
 if (!file || photoUploadRef.current || savingRef.current) return;
 photoUploadRef.current = true;

 try {
 setIsUploadingImage(true);
 setUploadTarget(target);
 setError(null);
 const url = await uploadRecipePhoto(file);
 if (target === 'card') {
   setRecipeCardImageUrl(url);
   setCardConfirmed(false);
 } else {
   setImageUrl(url);
 }
 } catch (err: any) {
 console.error(err);
 setError('Could not process photo. Please try a different image.');
 } finally {
 photoUploadRef.current = false;
 setIsUploadingImage(false);
 setUploadTarget(null);
 }
 };

 // Review a frozen snapshot before any database write.
 const handleReview = (e: React.FormEvent) => {
   e.preventDefault();
   if (savingRef.current || photoUploadRef.current || aiRequestRef.current || activeTab === 'ai') return;
   setError(null);
   let link: LinkPreviewData | undefined;
   if (websiteLink.trim()) {
     const fallback = parseUrlFallback(websiteLink);
     try {
       const parsed = new URL(fallback.url);
       if (!['http:', 'https:'].includes(parsed.protocol) || !parsed.hostname) throw new Error('Invalid address');
       link = linkPreview?.url === fallback.url ? linkPreview : fallback;
     } catch {
       if (activeTab === 'url') { setError('Please enter a valid recipe website address.'); scrollToTop(); return; }
     }
   }
   if (activeTab === 'url' && !link) {
     setError('Please paste a recipe website address.'); scrollToTop(); return;
   }
   const finalTitle = title.trim() || (activeTab === 'url' ? link?.title : '') || '';
   if (!finalTitle) { setError('Please enter a recipe title.'); scrollToTop(); return; }

   // Written text always wins over the upload tab. Never replace any entered
   // ingredient or direction with a placeholder when the user adds a photo.
   const complete = writtenIngredients.length > 0 && writtenInstructions.length > 0;
   if ((activeTab === 'manual' || hasWrittenText) && !complete) {
     setActiveTab('manual');
     setError('Please add at least one ingredient and one direction before sharing a written recipe. If you only have a written card, use Upload Recipe Card. Your draft stays here.');
     scrollToTop();
     return;
   }
   const isSameLegacyPhoto = isEditing && recipe?.sourceType === 'photo_note' && !recipe.recipeCardImageUrl && !recipeCardImageUrl && !!imageUrl && recipe.imageUrl === imageUrl;
   const isSameCard = isEditing && !!recipe?.recipeCardImageUrl && recipe.recipeCardImageUrl === recipeCardImageUrl;
   if (activeTab === 'photo' && !recipeCardImageUrl.trim() && !isSameLegacyPhoto && !complete) {
     setError('Please upload a photo of the written recipe card. A meal photo alone is not a recipe.');
     scrollToTop(); return;
   }
   const sourceType: Recipe['sourceType'] = complete ? 'manual' : activeTab === 'url' ? 'url' : 'photo_note';
   const photoOnly = sourceType === 'photo_note';
   const linkOnly = sourceType === 'url';
   if (photoOnly && !isSameLegacyPhoto && !isSameCard && !cardConfirmed) {
     setError('Confirm the photo shows the written recipe, or use Write from Scratch to add ingredients and directions.');
     scrollToTop();
     return;
   }
   const candidate: Omit<Recipe, 'id' | 'createdAt' | 'updatedAt'> = {
     title: finalTitle,
     subtitle: subtitle.trim() || (activeTab === 'url' ? link?.description : '') || '',
     category, imageUrl: imageUrl.trim() || (activeTab === 'url' ? link?.imageUrl : '') || '',
     recipeCardImageUrl: recipeCardImageUrl.trim(),
     emoji, storyNote: storyNote.trim(), contributorName: contributorName.trim() || 'Anonymous',
     prepTime: prepTime.trim(), cookTime: cookTime.trim(), servings: servings.trim(),
     sourceType, sourceUrl: link ? link.url : '',
     ingredients: complete ? writtenIngredients : photoOnly
       ? ['See recipe card photo above.'] : ['Visit link to view full ingredients and measurements.'],
     instructions: complete ? writtenInstructions : photoOnly
       ? ['Follow the steps on the uploaded recipe card photo.'] : ['Click the link button to open the full recipe on the original website.'],
   };
   if (linkOnly && !candidate.sourceUrl) return;
   // A recipe can carry both embedded photos; leave room under the Firestore
   // document limit for metadata, reviews, and other existing fields.
   if (new Blob([JSON.stringify({ ...recipe, ...candidate })]).size > 950000) {
     setError('These photos are too large together. Please replace one with a smaller photo; your recipe details are still saved in the draft.');
     scrollToTop(); return;
   }
   previewRequestRef.current++;
   setIsLoadingPreview(false);
   setReview(candidate);
   scrollToTop();
 };

 const confirmSave = async () => {
   if (!review || savingRef.current || savedRecipe) return;
   savingRef.current = true;
   setIsSaving(true);
   setError(null);
   try {
     let id: string;
     if (isEditing && recipe?.id) {
       id = recipe.id;
       await updateRecipe(id, review);
     } else {
       id = await createRecipe(review);
     }
     const now = Date.now();
     const saved: Recipe = { ...recipe, ...review, id, createdAt: recipe?.createdAt ?? now, updatedAt: now };
     clearRecipeDraft(storageKey);
     discardRef.current = true;
     if (review.contributorName && review.contributorName.toLowerCase() !== 'anonymous') saveAuthorName(review.contributorName);
     setSavedRecipe(saved);
     onSaved(saved);
     scrollToTop();
   } catch (err) {
     console.error('Could not save recipe:', err);
     setError('Could not save recipe. The form is still here. Check your internet connection and try again.');
     scrollToTop();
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
   scrollToTop();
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

 const renderPhotoField = (target: 'meal' | 'card') => {
   const card = target === 'card';
   const url = card ? recipeCardImageUrl : imageUrl;
   const existingLegacyPhoto = !card && recipe?.sourceType === 'photo_note' && !recipe.recipeCardImageUrl && imageUrl === recipe.imageUrl && !!imageUrl;
   const label = card ? 'Written recipe card photo' : existingLegacyPhoto ? 'Existing photo / meal photo' : 'Meal photo';
   return (
     <div className="min-w-0 rounded-xl border border-[#d6d7d8] p-3 space-y-2">
       <label className="block font-bold text-xs uppercase tracking-wider text-[#07263c]" htmlFor={`recipe-${target}-photo`}>{label}{card && activeTab === 'photo' && !hasWrittenText && !existingLegacyPhoto ? '' : ' (optional)'}</label>
       <p className="text-xs text-[#07263c]/70">{card ? 'Photo of the written ingredients and directions.' : 'A picture of what the finished food looks like.'}</p>
       {url && <img src={url} alt={card ? 'Recipe card' : 'Meal photo'} className="w-full max-h-44 object-contain border border-[#d6d7d8] rounded-xl bg-[#f9f6f0]" />}
       <div className="flex flex-wrap items-center gap-2">
         <label htmlFor={`recipe-${target}-photo`} className={`inline-flex gap-1.5 items-center px-3 min-h-11 rounded-xl border border-[#07263c]/40 text-sm font-semibold ${isUploadingImage || isSaving ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer bg-white'}`}>
           {uploadTarget === target ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
           {uploadTarget === target ? 'Uploading...' : url ? 'Replace photo' : card ? 'Add recipe card photo' : 'Add meal photo'}
         </label>
         <input id={`recipe-${target}-photo`} aria-label={card ? 'Upload recipe card photo' : 'Upload meal photo'} type="file" accept="image/*" disabled={isUploadingImage || isSaving} onChange={e => handlePhotoSelect(e, target)} className="sr-only" />
         {url && <button type="button" disabled={isUploadingImage || isSaving} onClick={() => { if (card) { setRecipeCardImageUrl(''); setCardConfirmed(false); } else setImageUrl(''); }} className="text-xs font-semibold underline text-[#8b3b24] min-h-11 px-1">Remove {card ? 'card' : 'meal'} photo</button>}
       </div>
       {existingLegacyPhoto && !recipeCardImageUrl && <button type="button" disabled={isUploadingImage || isSaving} onClick={() => { setRecipeCardImageUrl(imageUrl); setImageUrl(''); setCardConfirmed(false); }} className="text-xs font-semibold underline text-[#1b4332]">Use existing photo as the written recipe card</button>}
     </div>
   );
 };
 const renderPhotos = () => <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
   {activeTab === 'photo' && !hasWrittenText ? <>{renderPhotoField('card')}{renderPhotoField('meal')}</> : <>{renderPhotoField('meal')}{renderPhotoField('card')}</>}
 </div>;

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
 {savedRecipe ? 'Recipe saved!' : review ? 'Review Recipe' : isEditing
 ? 'Edit Recipe'
 : activeTab === 'url'
 ? 'Link a Recipe from Website'
 : 'Add New Family Recipe'}
 </h2>
 <p className="text-xs sm:text-sm text-[#07263c]/70">
 {savedRecipe ? 'Your cookbook has been updated.' : review ? 'Check that this looks right before saving.' : 'Add the recipe details and an optional photo.'}
 </p>
 </div>
 </div>
 <button
 onClick={closeModal}
 disabled={isSaving || isGeneratingAi || isUploadingImage}
 className="w-11 h-11 shrink-0 rounded-full flex items-center justify-center text-[#07263c]/50 hover:text-[#07263c] hover:bg-[#07263c]/20/50 transition-smooth"
 aria-label="Close"
 >
 <X className="w-6 h-6" />
 </button>
 </div>

 <div aria-label="Recipe progress" className="flex items-center justify-center gap-2 px-3 py-2.5 shrink-0 border-b border-[#d6d7d8] text-xs font-medium">
   {(['Details', 'Review', 'Saved'] as const).map((step, i) => {
     const current = savedRecipe ? 2 : review ? 1 : 0;
     return <React.Fragment key={step}>{i > 0 && <span aria-hidden="true" className="h-px w-4 bg-[#d6d7d8]" />}
       <span aria-current={current === i ? 'step' : undefined} className={`inline-flex items-center gap-1 ${current >= i ? 'text-[#1b4332] font-bold' : 'text-[#07263c]/60'}`}>
         {current > i || savedRecipe ? <Check aria-hidden="true" className="w-4 h-4" /> : <span aria-hidden="true" className="w-5 h-5 rounded-full border border-current inline-flex items-center justify-center">{i + 1}</span>}
         {step}
       </span>
     </React.Fragment>;
   })}
 </div>

 {/* Mode Selector Tabs — edits can also be converted to written recipes. */}
 {!review && !savedRecipe && (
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
 <span>Upload Recipe Card</span>
 </button>
 </div>
 )}

 {/* Modal Body */}
 <div ref={bodyRef} className="p-4 sm:p-6 overflow-y-auto overscroll-contain space-y-5 flex-1 min-h-0">
 {savedRecipe ? (
   <div role="status" className="space-y-3 text-center py-6">
     <div className="mx-auto w-14 h-14 bg-[#1b4332] text-white rounded-full flex items-center justify-center"><Check className="w-8 h-8" /></div>
     <h3 className="font-serif text-xl font-bold text-[#1b4332]">{isEditing ? 'Changes saved!' : 'Recipe added to the cookbook!'}</h3>
     <p className="font-semibold break-words">{savedRecipe.title}</p>
     <p className="text-sm">You can view or edit it anytime.</p>
   </div>
 ) : review ? (
   <>
     {error && <div role="alert" className="rounded-xl p-3 bg-red-50 border border-red-200 text-red-800 text-sm">{error}</div>}
     <RecipeSaveReview recipe={review} />
   </>
 ) : (
 <>
 {draftStatus && (
   <div className="flex items-start justify-between gap-2 px-3 py-2 rounded-xl bg-[#f9f6f0] text-xs">
     <span>{draftStatus === 'full' ? (restoredDraft ? 'Draft restored • saved on this device' : 'Draft saved on this device') : draftStatus === 'text' ? 'Text draft saved. Your photo may need to be attached again.' : 'Draft storage unavailable. Keep this form open until you save.'}
       {restoredDraft && recipe && restoredDraft.baseUpdatedAt !== recipe.updatedAt && <span className="block font-bold text-[#b0482a]">The cookbook recipe changed since this draft began. Review before saving.</span>}
     </span>
     <button type="button" onClick={discardDraft} disabled={isSaving || isGeneratingAi || isUploadingImage} className="shrink-0 font-semibold underline">Discard draft</button>
   </div>
 )}
 {activeTab === 'photo' && (
   <div className="p-3 rounded-xl border border-[#d6d7d8] bg-[#f9f6f0] text-sm space-y-2">
     <p>{hasWrittenText ? 'Your written details are kept. The photo will be attached to the full recipe once the ingredients and directions are complete.' : 'Use this option for a photo of a written recipe card, not just a picture of the finished meal.'}</p>
     <button type="button" onClick={() => changeTab('manual')} className="text-[#1b4332] font-bold underline">{hasWrittenText ? 'Continue editing written details' : isEditing ? 'Add ingredients & directions' : 'Write a recipe and attach a meal photo'}</button>
   </div>
 )}
 {aiFilledNotice && activeTab === 'manual' && (
 <div className={`p-4 rounded-xl border text-sm font-medium flex items-start justify-between gap-2 ${writtenIngredients.length && writtenInstructions.length ? 'bg-[#1b4332]/10 border-[#1b4332]/40 text-[#1b4332]' : 'bg-[#f9f6f0] border-[#c85a3a]/40 text-[#8b3b24]'}`}>
 <span>{writtenIngredients.length && writtenInstructions.length ? <><Check aria-hidden="true" className="inline w-4 h-4 mr-1" /><strong>AI filled in the recipe.</strong> Check the details, then tap <strong>Review Recipe</strong>.</> : <><strong>AI returned partial details.</strong> Add any missing ingredients and directions before reviewing.</>} Nothing is saved to the cookbook yet.</span>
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
 {aiImageFile && <p className="text-xs text-[#07263c]/70">If you leave before generating, you may need to select this input photo again.</p>}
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
 <form id="recipe-form" onSubmit={handleReview} className="space-y-5">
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
 onChange={(e) => { titleEditedRef.current = true; setTitle(e.target.value); }}
 className="w-full px-4 py-2.5 rounded-xl bg-white border border-[#d6d7d8] focus:outline-none focus:border-[#07263c] text-sm text-[#07263c]"
 />
 </div>
 <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
 {renderContributorField()}
 {renderCategoryField()}
 </div>

 {renderPhotos()}
 {!hasWrittenText && recipeCardImageUrl && (!isEditing || recipe?.recipeCardImageUrl !== recipeCardImageUrl) && (
   <label className="flex items-start gap-3 text-sm p-3 rounded-xl border border-[#07263c]/30">
     <input type="checkbox" checked={cardConfirmed} onChange={e => setCardConfirmed(e.target.checked)} className="w-5 h-5 shrink-0 accent-[#1b4332]" />
     <span>This photo contains the written ingredients and directions.</span>
   </label>
 )}
 <div className="space-y-1.5">
   <label htmlFor="photo-recipe-note" className="block text-xs font-bold uppercase tracking-wider">Optional family note</label>
   <textarea id="photo-recipe-note" rows={2} value={storyNote} onChange={(e) => setStoryNote(e.target.value)} className="w-full px-3 py-2.5 rounded-xl border border-[#07263c] text-sm" />
 </div>
 </form>
 ) : activeTab === 'url' ? (
 <form id="recipe-form" onSubmit={handleReview} className="space-y-6">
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

 {renderPhotos()}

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
 <form id="recipe-form" onSubmit={handleReview} className="space-y-6">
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
 onChange={(e) => { titleEditedRef.current = true; setTitle(e.target.value); }}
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

 {/* Both photos are independent and optional for a full written recipe. */}
 {renderPhotos()}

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
 ({writtenIngredients.length} items)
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
 ({writtenInstructions.length} steps)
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
  </>
 )}
 </div>

 {/* Footer actions */}
 <div className="bg-[#f8fafb] px-4 sm:px-6 py-3 border-t border-[#07263c] flex items-center justify-between gap-2 shrink-0 sticky bottom-0 z-10">
 {savedRecipe ? (
   <>
     <button type="button" onClick={closeModal} className="px-4 py-2.5 rounded-xl border border-[#07263c] bg-white text-sm font-semibold">Done</button>
     {onViewSaved && <button type="button" onClick={() => { onClose(); onViewSaved(savedRecipe); }} className="px-4 py-2.5 rounded-xl bg-[#1b4332] text-white text-sm font-semibold">View Recipe</button>}
   </>
 ) : review ? (
   <>
     <button type="button" disabled={isSaving} onClick={() => { setReview(null); setError(null); scrollToTop(); }} className="px-3 py-2.5 rounded-xl border border-[#07263c] bg-white text-sm font-medium disabled:opacity-50">Back to Edit</button>
     <button type="button" disabled={isSaving} onClick={confirmSave} className="px-4 min-h-11 py-2.5 rounded-xl bg-[#1b4332] text-white font-semibold text-sm inline-flex items-center gap-2 disabled:opacity-50">
       {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
       {isSaving ? 'Saving...' : isEditing ? 'Save Changes' : 'Add to Cookbook'}
     </button>
   </>
 ) : (
   <>
     <button type="button" onClick={closeModal} disabled={isSaving || isUploadingImage || isGeneratingAi} className="px-3 py-2.5 rounded-xl border border-[#07263c] bg-white text-sm font-medium disabled:opacity-50">{draftStatus && draftStatus !== 'none' ? 'Close Draft' : 'Cancel'}</button>
     {activeTab !== 'ai' && <button type="submit" form="recipe-form" disabled={isSaving || isUploadingImage || isLoadingPreview} className="px-4 min-h-11 py-2.5 rounded-xl bg-[#07263c] text-white font-semibold text-sm inline-flex items-center gap-2 disabled:opacity-50">
       {isLoadingPreview ? 'Getting preview...' : 'Review Recipe'}
     </button>}
   </>
 )}
 </div>
 </div>
 </div>
 );
};

function RecipeSaveReview({ recipe }: { recipe: Omit<Recipe, 'id' | 'createdAt' | 'updatedAt'> }) {
  const content = recipeContent(recipe);
  return (
    <div className="space-y-4 break-words">
      <div className="flex flex-wrap items-start gap-3">
        {recipe.imageUrl && <img src={recipe.imageUrl} alt="Meal photo preview" className="w-24 h-24 object-contain rounded-xl border border-[#d6d7d8] bg-[#f9f6f0] shrink-0" />}
        <div className="flex-1 min-w-0">
          <h3 className="font-serif text-xl font-bold">{recipe.title}</h3>
          <p className="text-xs text-[#07263c]/70">{recipe.category} · Added by {recipe.contributorName}</p>
          {recipe.subtitle && <p className="text-sm mt-1">{recipe.subtitle}</p>}
          {(recipe.prepTime || recipe.cookTime || recipe.servings) && <p className="text-xs mt-2">{[recipe.prepTime && 'Prep: ' + recipe.prepTime, recipe.cookTime && 'Cook: ' + recipe.cookTime, recipe.servings && 'Servings: ' + recipe.servings].filter(Boolean).join(' · ')}</p>}
        </div>
      </div>
      {recipe.recipeCardImageUrl && (
        <div className="space-y-1.5">
          <h4 className="font-semibold text-sm">Written recipe card</h4>
          <img src={recipe.recipeCardImageUrl} alt="Written recipe card preview" className="w-full max-h-[60dvh] object-contain border border-[#d6d7d8] rounded-xl bg-[#f9f6f0]" />
        </div>
      )}
      {content.complete ? (
        <>
          <p className="flex items-center gap-2 text-sm font-semibold text-[#1b4332]"><Check className="w-5 h-5 shrink-0" /> Ingredients and directions are included</p>
          <section className="border-t border-[#d6d7d8] pt-3 space-y-2">
            <h4 className="font-bold text-sm">Ingredients ({content.ingredients.length})</h4>
            <ul className="list-disc pl-5 text-sm space-y-1">{content.ingredients.map((line, i) => <li key={i}>{line}</li>)}</ul>
          </section>
          <section className="border-t border-[#d6d7d8] pt-3 space-y-2">
            <h4 className="font-bold text-sm">Directions ({content.instructions.length})</h4>
            <ol className="list-decimal pl-5 text-sm space-y-1">{content.instructions.map((line, i) => <li key={i}>{line}</li>)}</ol>
          </section>
        </>
      ) : recipe.sourceType === 'photo_note' ? (
        <div className="p-3 rounded-xl border border-[#c85a3a]/50 bg-[#f9f6f0] text-sm">
          <strong>Photo-only recipe</strong><p>No written ingredients or directions will be saved. Make sure the photo shows the actual recipe, not just the finished dish. Use Back to Edit to enter the recipe.</p>
        </div>
      ) : (
        <p className="text-sm p-3 rounded-xl bg-[#f9f6f0]">Website bookmark: the complete recipe stays on the original website.</p>
      )}
      {recipe.sourceUrl && <a className="text-sm font-semibold underline break-all" href={recipe.sourceUrl} target="_blank" rel="noopener noreferrer">Original recipe website</a>}
      {recipe.storyNote && <div className="border-t border-[#d6d7d8] pt-3"><h4 className="font-bold text-sm">Family note</h4><p className="text-sm whitespace-pre-wrap">{recipe.storyNote}</p></div>}
    </div>
  );
}
