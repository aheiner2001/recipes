import React, { useState, useEffect } from 'react';
import { Recipe, RECIPE_CATEGORIES, DiscussionPost, CookingTip } from './types/recipe';
import {
 subscribeToRecipes,
 toggleFavorite,
 deleteRecipe,
 subscribeToDiscussion,
 addDiscussionPost,
 deleteDiscussionPost,
 subscribeToCookingTips,
 addCookingTip,
 getSavedAuthorNames,
 saveAuthorName
} from './services/recipeService';
import { RecipeCard } from './components/RecipeCard';
import { RecipeModal } from './components/RecipeModal';
import { RecipeDetailModal } from './components/RecipeDetailModal';
import {
 Plus,
 Search,
 BookOpen,
 Heart,
 Sparkles,
 ChefHat,
 MessageSquare,
 Send,
 Menu,
 X
} from 'lucide-react';

export function App() {
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState<string>('All Recipes');
  const [reviewFilter, setReviewFilter] = useState<'all' | 'cheap-easy' | 'quick' | 'takes-time'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [onlyFavorites, setOnlyFavorites] = useState(false);

 // Modals state
 const [isAddEditModalOpen, setIsAddEditModalOpen] = useState(false);
 const [editingRecipe, setEditingRecipe] = useState<Recipe | null>(null);
 const [editingMode, setEditingMode] = useState<'manual' | undefined>();
 const [viewingRecipe, setViewingRecipe] = useState<Recipe | null>(null);
 const [pendingSavedRecipe, setPendingSavedRecipe] = useState<Recipe | null>(null);
 // Always resolve an open detail dialog against the current realtime snapshot.
 const liveViewingRecipe = viewingRecipe?.id
   ? recipes.find((r) => r.id === viewingRecipe.id) ?? (pendingSavedRecipe?.id === viewingRecipe.id ? pendingSavedRecipe : null)
   : viewingRecipe;

 useEffect(() => {
   if (pendingSavedRecipe && recipes.some(r => r.id === pendingSavedRecipe.id)) setPendingSavedRecipe(null);
 }, [recipes, pendingSavedRecipe]);

 // Kitchen Board state
 const [activeView, setActiveView] = useState<'recipes' | 'board' | 'tips'>('recipes');
 const [posts, setPosts] = useState<DiscussionPost[]>([]);
 const [boardAuthor, setBoardAuthor] = useState(getSavedAuthorNames()[0] || '');
 const [boardText, setBoardText] = useState('');
 const [taggedRecipe, setTaggedRecipe] = useState<{ id: string; title: string } | null>(null);

 // Cooking Tips state
 const [cookingTips, setCookingTips] = useState<CookingTip[]>([]);
 const [mobileExpanded, setMobileExpanded] = useState(false);

 useEffect(() => {
   if (!mobileExpanded) return;
   const onKeyDown = (event: KeyboardEvent) => {
     if (event.key === 'Escape') setMobileExpanded(false);
   };
   window.addEventListener('keydown', onKeyDown);
   return () => window.removeEventListener('keydown', onKeyDown);
 }, [mobileExpanded]);
 const [tipAuthor, setTipAuthor] = useState(getSavedAuthorNames()[0] || '');
 const [tipText, setTipText] = useState('');
 const [tipMethod, setTipMethod] = useState('');
 const [tipFood, setTipFood] = useState('');
 const [tipTempTime, setTipTempTime] = useState('');
 const [tipLinkedRecipeId, setTipLinkedRecipeId] = useState('');

 useEffect(() => {
 const unsub = subscribeToDiscussion(setPosts);
 const unsubTips = subscribeToCookingTips(setCookingTips);
 return () => {
 unsub();
 unsubTips();
 };
 }, []);

 const handleAddCookingTip = async (e: React.FormEvent) => {
 e.preventDefault();
 if (!tipText.trim()) return;
 const author = tipAuthor.trim() || 'Anonymous';
 if (tipAuthor.trim()) saveAuthorName(author);
 const linked = recipes.find((r) => r.id === tipLinkedRecipeId);
 await addCookingTip({
 author,
 text: tipText.trim(),
 ...(tipMethod.trim() ? { method: tipMethod.trim() } : {}),
 ...(tipFood.trim() ? { food: tipFood.trim() } : {}),
 ...(tipTempTime.trim() ? { tempTime: tipTempTime.trim() } : {}),
 ...(linked?.id ? { linkedRecipeId: linked.id, linkedRecipeTitle: linked.title } : {}),
 createdAt: Date.now(),
 });
 setTipText('');
 setTipMethod('');
 setTipFood('');
 setTipTempTime('');
 setTipLinkedRecipeId('');
 };

 const handleAddBoardPost = async (e: React.FormEvent) => {
 e.preventDefault();
 if (!boardText.trim()) return;
 const author = boardAuthor.trim() || 'Anonymous';
 if (boardAuthor.trim()) saveAuthorName(author);
 await addDiscussionPost({
 author,
 text: boardText.trim(),
 ...(taggedRecipe?.id ? { recipeId: taggedRecipe.id, recipeTitle: taggedRecipe.title } : {}),
 createdAt: Date.now(),
 });
 setBoardText('');
 setTaggedRecipe(null);
 };

 // Realtime subscription to Firebase Firestore
 useEffect(() => {
 const unsubscribe = subscribeToRecipes((items) => {
 setRecipes(items);
 setLoading(false);
 });

 // Teardown listener to prevent leaks
 return () => unsubscribe();
 }, []);

 // Handle open editor
 const handleEditRecipe = (recipeToEdit: Recipe, mode?: 'manual') => {
 setViewingRecipe(null);
 setEditingRecipe(recipeToEdit);
 setEditingMode(mode);
 setIsAddEditModalOpen(true);
 };

 // Handle delete
 const handleDeleteRecipe = async (id: string) => {
 try {
 await deleteRecipe(id);
 setViewingRecipe(null);
 } catch (e) {
 console.error('Delete error:', e);
 }
 };

 // Filter recipes
 const filteredRecipes = recipes.filter((r) => {
 if (onlyFavorites && !r.isFavorite) return false;

    if (selectedCategory !== 'All Recipes' && r.category !== selectedCategory) return false;

    if (reviewFilter === 'cheap-easy') {
      if (!r.review || r.review.ease < 4 || r.review.price < 4) return false;
    } else if (reviewFilter === 'quick') {
      if (!r.review || r.review.time < 4) return false;
    } else if (reviewFilter === 'takes-time') {
      if (!r.review || r.review.time > 2) return false;
    }

 if (searchQuery.trim()) {
 const q = searchQuery.trim().toLowerCase();
 const inTitle = r.title.toLowerCase().includes(q);
 const inSubtitle = r.subtitle?.toLowerCase().includes(q);
 const inContributor = r.contributorName?.toLowerCase().includes(q);
 const inStory = r.storyNote?.toLowerCase().includes(q);
 const inIngredients = r.ingredients.some((ing) => ing.toLowerCase().includes(q));

 return inTitle || inSubtitle || inContributor || inStory || inIngredients;
 }

 return true;
 });

 const openView = (view: typeof activeView) => {
   setActiveView(view);
   setMobileExpanded(false);
 };
 const openAddRecipe = () => {
   setMobileExpanded(false);
   setEditingRecipe(null);
   setEditingMode(undefined);
   setIsAddEditModalOpen(true);
 };

 const renderSearch = (className: string) => (
   <div className={`relative ${className}`}>
     <Search aria-hidden="true" className="w-4 h-4 text-[#07263c]/50 absolute left-3.5 top-1/2 -translate-y-1/2" />
     <input
       type="search"
       aria-label="Search recipes"
       placeholder="Search ingredients, names..."
       value={searchQuery}
       onChange={(e) => setSearchQuery(e.target.value)}
       onKeyDown={(e) => { if (e.key === 'Enter') setMobileExpanded(false); }}
       className="w-full pl-9 pr-4 py-2.5 rounded-xl bg-white border border-[#07263c] text-sm text-[#07263c] placeholder-[#07263c]/60 focus:outline-none focus:ring-2 focus:ring-[#07263c]"
     />
   </div>
 );

 const renderViewSwitcher = () => (
   <nav aria-label="Cookbook sections" className="flex flex-wrap items-center gap-2">
     {([
       { id: 'recipes', label: `Recipes (${recipes.length})`, icon: BookOpen },
       { id: 'board', label: `Kitchen Board (${posts.length})`, icon: MessageSquare },
       { id: 'tips', label: `Cooking Tips (${cookingTips.length})`, icon: Sparkles },
     ] as const).map(({ id, label, icon: Icon }) => (
       <button
         key={id}
         type="button"
         aria-pressed={activeView === id}
         onClick={() => openView(id)}
         className={`inline-flex items-center gap-2 px-3.5 sm:px-4 min-h-11 lg:min-h-0 py-2 rounded-xl border text-xs font-bold uppercase tracking-wider transition-colors ${activeView === id
           ? id === 'tips' ? 'bg-[#1b4332] text-white border-[#1b4332] border-b-[#c85a3a]' : 'bg-[#07263c] text-white border-[#07263c] border-b-[#c85a3a]'
           : 'bg-[#f9f6f0] text-[#07263c] border-[#d6d7d8] hover:border-[#07263c]'}`}
       >
         <Icon aria-hidden="true" className="w-3.5 h-3.5 shrink-0" />
         {label}
       </button>
     ))}
   </nav>
 );

 return (
 <div className="min-h-screen bg-[#ffffff] text-[#07263c] flex flex-col selection:bg-[#becfd7] selection:text-[#07263c]">
 {/* Keep a stable space below the fixed mobile header. Expanding the menu never changes page height. */}
 <div aria-hidden="true" className="h-16 shrink-0 lg:hidden" />
 <div aria-hidden="true" className="hidden lg:block h-[3px] w-full bg-[#c85a3a]" />
 <header className="fixed inset-x-0 top-0 z-30 h-16 shrink-0 lg:h-auto lg:sticky bg-white border-b-2 border-[#07263c] max-lg:border-t-[3px] max-lg:border-t-[#c85a3a]">
   <div className="max-w-7xl mx-auto h-full lg:h-auto px-3 sm:px-6 lg:px-8 lg:py-5 flex items-center justify-between gap-2 lg:gap-4">
     <div className="flex items-center gap-2 lg:gap-4 min-w-0">
       <div className="w-8 h-8 lg:w-12 lg:h-12 rounded-xl border border-[#d6d7d8] bg-[#07263c] text-white flex items-center justify-center shrink-0">
         <ChefHat aria-hidden="true" className="w-5 h-5 lg:w-7 lg:h-7" />
       </div>
       <div className="min-w-0">
         <h1 className="font-serif font-bold text-[#07263c] tracking-tight text-base leading-tight break-words lg:text-3xl">
           <span className="lg:hidden">Goodman<br className="sm:hidden" /> <span>Cookbook</span></span>
           <span className="hidden lg:inline">The Goodman Cookbook</span>
         </h1>
         <p className="hidden lg:block text-sm text-[#07263c]/70 font-medium">Collected recipes, notes & kitchen tips</p>
       </div>
     </div>
     <div className="flex items-center gap-2 shrink-0">
       {activeView === 'recipes' && renderSearch('hidden lg:block lg:w-64')}
       <button
         type="button"
         aria-label={mobileExpanded ? 'Close cookbook menu' : 'Open cookbook menu'}
         aria-expanded={mobileExpanded}
         aria-controls="cookbook-menu"
         onClick={() => setMobileExpanded((v) => !v)}
         className="lg:hidden w-11 h-11 rounded-xl border border-[#d6d7d8] bg-[#f9f6f0] flex items-center justify-center"
       >
         {mobileExpanded ? <X aria-hidden="true" className="w-5 h-5" /> : <Menu aria-hidden="true" className="w-5 h-5" />}
       </button>
       <button type="button" onClick={openAddRecipe} className="min-h-11 px-3 lg:px-5 py-2.5 rounded-xl bg-[#07263c] hover:bg-[#0b3959] text-white font-semibold text-xs sm:text-sm lg:text-base flex items-center gap-1.5 lg:gap-2 shrink-0 transition-colors">
         <Plus aria-hidden="true" className="w-4 h-4 lg:w-5 lg:h-5 stroke-[2.5]" />
         <span>Add Recipe</span>
       </button>
     </div>
   </div>

   {/* Mobile uses an overlay instead of a scroll-driven reflow. Desktop keeps the full navigation. */}
   <div id="cookbook-menu" className={`${mobileExpanded ? 'block' : 'hidden'} lg:block max-lg:absolute max-lg:top-full max-lg:inset-x-0 max-lg:max-h-[calc(100dvh-4rem)] max-lg:overflow-y-auto max-lg:overscroll-contain max-lg:bg-white max-lg:border-b-2 max-lg:border-[#07263c] max-lg:shadow-lg`}>
     {activeView === 'recipes' && renderSearch('lg:hidden mx-4 my-3')}
     <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-2 lg:pt-0 pb-3">
       {renderViewSwitcher()}
     </div>
     {activeView === 'recipes' && (
       <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-3 pt-1 flex flex-wrap items-center gap-2">
         {RECIPE_CATEGORIES.map((cat) => (
           <button
             key={cat}
             type="button"
             aria-pressed={selectedCategory === cat}
             onClick={() => { setSelectedCategory(cat); setOnlyFavorites(false); setMobileExpanded(false); }}
             className={`px-3 sm:px-4 py-2 min-h-11 lg:min-h-0 rounded-xl border text-xs sm:text-sm font-semibold whitespace-nowrap transition-colors ${selectedCategory === cat ? 'bg-[#07263c] text-white border-[#07263c]' : 'bg-[#f9f6f0] hover:border-[#07263c] text-[#07263c] border-[#d6d7d8]'}`}
           >
             {cat}
           </button>
         ))}
         <div aria-hidden="true" className="hidden lg:block h-6 w-px bg-[#07263c]/20 shrink-0 mx-1" />
         {([
           { id: 'cheap-easy', label: 'Cheap & Easy' },
           { id: 'quick', label: 'Quick' },
           { id: 'takes-time', label: 'Takes Time' },
         ] as const).map((f) => (
           <button
             key={f.id}
             type="button"
             aria-pressed={reviewFilter === f.id}
             onClick={() => { setReviewFilter(reviewFilter === f.id ? 'all' : f.id); setMobileExpanded(false); }}
             className={`px-3 py-2 min-h-11 lg:min-h-0 rounded-xl border text-xs font-semibold whitespace-nowrap transition-colors ${reviewFilter === f.id ? 'bg-[#1b4332] text-white border-[#1b4332]' : 'bg-[#f9f6f0] hover:border-[#07263c] text-[#07263c] border-[#d6d7d8]'}`}
           >
             {f.label}
           </button>
         ))}
         <div aria-hidden="true" className="hidden lg:block h-6 w-px bg-[#07263c]/20 shrink-0 mx-1" />
         <button
           type="button"
           aria-pressed={onlyFavorites}
           onClick={() => { setOnlyFavorites(!onlyFavorites); setMobileExpanded(false); }}
           className={`px-4 py-2 min-h-11 lg:min-h-0 rounded-xl border text-xs sm:text-sm font-semibold whitespace-nowrap transition-colors flex items-center gap-1.5 ${onlyFavorites ? 'bg-[#07263c] text-white border-[#07263c]' : 'bg-white hover:bg-[#f8fafb] text-[#07263c] border-[#07263c]'}`}
         >
           <Heart aria-hidden="true" className={`w-3.5 h-3.5 ${onlyFavorites ? 'fill-current' : ''}`} />
           Favorites ({recipes.filter((r) => r.isFavorite).length})
         </button>
       </div>
     )}
   </div>
 </header>
 {mobileExpanded && (
   <button type="button" aria-label="Dismiss cookbook menu" onClick={() => setMobileExpanded(false)} className="fixed inset-x-0 top-16 bottom-0 z-20 bg-[#07263c]/20 lg:hidden" />
 )}

 {/* Main Container */}
 {activeView === 'recipes' && (
 <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
 {/* Recipe Grid or Empty State */}
 {loading ? (
 <div className="py-20 flex flex-col items-center justify-center space-y-3">
 <div className="w-10 h-10 border-4 border-[#07263c] border-t-transparent rounded-full animate-spin" />
 <p className="text-sm text-[#07263c]/70 font-medium">Opening the Goodman cookbook...</p>
 </div>
 ) : filteredRecipes.length > 0 ? (
 <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
 {filteredRecipes.map((recipe) => (
 <RecipeCard
 key={recipe.id || recipe.title}
 recipe={recipe}
 onSelect={(selected) => setViewingRecipe(selected)}
 onToggleFavorite={(e, r) => {
 e.stopPropagation();
 toggleFavorite(r);
 }}
 />
 ))}
 </div>
 ) : (
 <div className="py-16 px-6 text-center bg-white rounded-xl border border-[#07263c] max-w-md mx-auto space-y-4">
 <div className="w-16 h-16 rounded-full bg-[#becfd7]/30 text-[#07263c]/50 mx-auto flex items-center justify-center text-3xl">
 🍳
 </div>
 <h3 className="font-serif text-xl font-bold text-[#07263c]">
 No recipes found
 </h3>
 <p className="text-xs text-[#07263c]/70">
 {searchQuery
 ? `No recipes match "${searchQuery}". Try a different keyword or clear your filter.`
 : 'No recipes in this section yet. Tap "Add Recipe" to start!'}
 </p>
 <button
 onClick={() => {
 setSearchQuery('');
 setSelectedCategory('All Recipes');
 setOnlyFavorites(false);
 setReviewFilter('all');
 }}
 className="px-4 py-2 bg-[#becfd7]/30 hover:bg-[#becfd7]/60 text-[#07263c] rounded-xl text-xs font-semibold transition-smooth"
 >
 Show all recipes
 </button>
 </div>
 )}
 </main>
 )}

 {activeView === 'board' && (
 <section aria-label="Kitchen chat" className="flex-1 min-w-0 max-w-3xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6">
 <div className="bg-[#f8fafb] border border-[#d6d7d8] rounded-xl flex flex-col min-w-0 w-full h-[65vh] supports-[height:1dvh]:h-[65dvh] min-h-[420px] overflow-hidden">
 {/* Chat Header */}
 <div className="px-4 py-3 border-b-2 border-[#07263c] bg-[#ffffff] shrink-0 min-w-0 flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center justify-between gap-2">
 <div className="flex items-center gap-2 min-w-0">
 <MessageSquare className="w-4 h-4 text-[#07263c]" />
 <h2 className="text-sm font-bold uppercase tracking-wider text-[#07263c]">
 Kitchen Chat
 </h2>
 </div>
 {recipes.length > 0 && (
 <select
 aria-label="Tag a recipe (optional)"
 value={taggedRecipe?.id || ''}
 onChange={(e) => {
 const found = recipes.find((r) => r.id === e.target.value);
 setTaggedRecipe(found?.id ? { id: found.id, title: found.title } : null);
 }}
 className="w-full min-w-0 max-w-full sm:w-auto sm:max-w-[65%] truncate min-h-11 sm:min-h-0 px-2.5 py-1 rounded-xl bg-white border border-[#07263c] text-xs text-[#07263c]"
 >
 <option value="">Tag a recipe (optional)</option>
 {recipes.map((r) => (
 <option key={r.id} value={r.id}>{r.title}</option>
 ))}
 </select>
 )}
 </div>

 {/* Chat Messages */}
 <div className="flex-1 min-h-0 min-w-0 overflow-y-auto overscroll-contain p-3 sm:p-4 gap-3 flex flex-col-reverse">
 {posts.length === 0 ? (
 <p className="text-sm text-[#07263c]/60 italic text-center my-auto">
 No messages yet. Say hello or ask a cooking question!
 </p>
 ) : (
 posts.map((post) => {
 const isMe = boardAuthor.trim() && post.author.toLowerCase() === boardAuthor.trim().toLowerCase();
 return (
 <div key={post.id} className={`flex flex-col min-w-0 shrink-0 ${isMe ? 'items-end' : 'items-start'}`}>
 <div
 className={`min-w-0 max-w-[90%] sm:max-w-[82%] px-3.5 py-2.5 rounded-xl border border-[#d6d7d8] space-y-1.5 ${
 isMe ? 'bg-[#07263c] text-[#ffffff]' : 'bg-white text-[#07263c]'
 }`}
 >
 <div className="flex items-start justify-between gap-2 min-w-0 text-[11px]">
 <span className={`min-w-0 flex-1 [overflow-wrap:anywhere] font-bold ${isMe ? 'text-[#becfd7]' : 'text-[#07263c]'}`}>
 {post.author}
 </span>
 <div className="flex items-center gap-2 shrink-0">
 <span className={isMe ? 'text-[#ffffff]/60' : 'text-[#07263c]/50'}>
 {new Date(post.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
 </span>
 {post.id && (
 <button
 type="button"
 onClick={() => {
 if (window.confirm('Remove this message from Kitchen Chat?')) {
 deleteDiscussionPost(post.id!);
 }
 }}
 aria-label="Remove message"
 className={`p-1.5 -m-1 rounded-lg hover:text-[#c85a3a] font-bold transition-smooth ${isMe ? 'text-[#ffffff]/60' : 'text-[#07263c]/50'}`}
 title="Remove message"
 >
 ×
 </button>
 )}
 </div>
 </div>
 <p className="text-sm leading-relaxed whitespace-pre-wrap [overflow-wrap:anywhere]">{post.text}</p>
 {post.recipeId && post.recipeTitle && (
 <button
 type="button"
 onClick={() => {
 const found = recipes.find((r) => r.id === post.recipeId);
 if (found) setViewingRecipe(found);
 }}
 className="inline-flex max-w-full min-w-0 items-center text-left gap-1 px-2 py-0.5 rounded-xl bg-[#becfd7] border border-[#07263c] text-[11px] font-bold text-[#07263c] hover:bg-[#07263c] hover:text-white transition-smooth"
 >
 <span className="min-w-0 [overflow-wrap:anywhere]">Recipe: {post.recipeTitle}</span>
 </button>
 )}
 </div>
 </div>
 );
 })
 )}
 </div>

 {/* Chat Composer */}
 <form onSubmit={handleAddBoardPost} className="shrink-0 min-w-0 p-3 border-t-2 border-[#07263c] bg-[#ffffff] space-y-2">
 {taggedRecipe && (
 <div className="inline-flex max-w-full min-w-0 items-center gap-2 px-2.5 py-0.5 rounded-xl bg-[#becfd7]/30 border border-[#07263c] text-xs font-bold text-[#07263c]">
 <span title={taggedRecipe.title} className="min-w-0 line-clamp-2 [overflow-wrap:anywhere]">Tagged: {taggedRecipe.title}</span>
 <button type="button" aria-label="Remove recipe tag" onClick={() => setTaggedRecipe(null)} className="shrink-0 p-1 text-[#07263c] hover:underline">
 ×
 </button>
 </div>
 )}
 <div className="flex min-w-0 flex-col sm:flex-row gap-2">
 <input
 type="text"
 placeholder="Your name"
 value={boardAuthor}
 onChange={(e) => setBoardAuthor(e.target.value)}
 className="w-full min-w-0 sm:w-32 sm:shrink-0 px-3 py-2 rounded-xl bg-white border border-[#d6d7d8] text-sm text-[#07263c] focus:outline-none focus:border-[#07263c]"
 />
 <input
 type="text"
 placeholder="Type a message..."
 value={boardText}
 onChange={(e) => setBoardText(e.target.value)}
 className="w-full min-w-0 sm:w-0 sm:flex-1 px-3 py-2 rounded-xl bg-white border border-[#d6d7d8] text-sm text-[#07263c] focus:outline-none focus:border-[#07263c]"
 />
 <button
 type="submit"
 disabled={!boardText.trim()}
 className="inline-flex shrink-0 min-h-11 sm:min-h-0 items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#07263c] border border-[#d6d7d8] text-white text-sm font-bold hover:bg-[#0b3959] disabled:opacity-50 transition-smooth"
 >
 <Send className="w-4 h-4" />
 <span>Send</span>
 </button>
 </div>
 </form>
 </div>
 </section>
 )}

 {activeView === 'tips' && (
 <section aria-label="Cooking tips" className="min-w-0 w-full max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
 <form onSubmit={handleAddCookingTip} className="p-4 rounded-xl bg-[#f8fafb] border border-[#d6d7d8] space-y-3">
 <p className="text-xs font-bold uppercase tracking-wider text-[#07263c]">
 Add a cooking tip (all tags optional)
 </p>
 <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
 <input
 type="text"
 placeholder="Method (e.g. Air Fryer)"
 value={tipMethod}
 onChange={(e) => setTipMethod(e.target.value)}
 className="w-full min-w-0 px-3 py-1.5 rounded-xl bg-white border border-[#07263c] text-xs text-[#07263c] focus:outline-none focus:border-[#07263c]"
 />
 <input
 type="text"
 placeholder="Food (e.g. Chicken)"
 value={tipFood}
 onChange={(e) => setTipFood(e.target.value)}
 className="w-full min-w-0 px-3 py-1.5 rounded-xl bg-white border border-[#07263c] text-xs text-[#07263c] focus:outline-none focus:border-[#07263c]"
 />
 <input
 type="text"
 placeholder="Temp / Time (e.g. 400°F · 18m)"
 value={tipTempTime}
 onChange={(e) => setTipTempTime(e.target.value)}
 className="w-full min-w-0 px-3 py-1.5 rounded-xl bg-white border border-[#07263c] text-xs text-[#07263c] focus:outline-none focus:border-[#07263c]"
 />
 </div>
 <div className="flex min-w-0 flex-col sm:flex-row gap-2">
 <input
 type="text"
 placeholder="Your name"
 value={tipAuthor}
 onChange={(e) => setTipAuthor(e.target.value)}
 className="w-full min-w-0 sm:w-32 sm:shrink-0 px-3 py-2 rounded-xl bg-white border border-[#d6d7d8] text-sm text-[#07263c] focus:outline-none focus:border-[#07263c]"
 />
 <input
 type="text"
 placeholder="Share a tip or alternative..."
 value={tipText}
 onChange={(e) => setTipText(e.target.value)}
 className="w-full min-w-0 sm:w-0 sm:flex-1 px-3 py-2 rounded-xl bg-white border border-[#d6d7d8] text-sm text-[#07263c] focus:outline-none focus:border-[#07263c]"
 />
 <button
 type="submit"
 disabled={!tipText.trim()}
 className="shrink-0 px-4 py-2 rounded-xl bg-[#c85a3a] text-white text-sm font-bold hover:bg-[#b0482a] disabled:opacity-50 transition-smooth"
 >
 Add Tip
 </button>
 </div>
 {recipes.length > 0 && (
 <select
 aria-label="Optional: link an alternative recipe"
 value={tipLinkedRecipeId}
 onChange={(e) => setTipLinkedRecipeId(e.target.value)}
 className="w-full max-w-full min-w-0 truncate px-3 py-1.5 rounded-xl bg-white border border-[#07263c]/60 text-xs text-[#07263c]"
 >
 <option value="">Optional: link an alternative recipe...</option>
 {recipes.map((r) => (
 <option key={r.id} value={r.id}>{r.title}</option>
 ))}
 </select>
 )}
 </form>

 <div className="space-y-3">
 {cookingTips.length === 0 ? (
 <p className="text-sm text-[#07263c]/70 italic text-center py-8">
 No cooking tips yet. Add the first one!
 </p>
 ) : (
 cookingTips.map((tip) => (
 <div key={tip.id} className="min-w-0 p-4 rounded-xl bg-[#f8fafb] border border-[#d6d7d8] space-y-2 [overflow-wrap:anywhere]">
 <div className="flex flex-wrap items-center gap-1.5">
 <span className="min-w-0 max-w-full text-xs font-bold text-[#c85a3a] mr-1">{tip.author}</span>
 {tip.method && (
 <span className="min-w-0 max-w-full px-2 py-0.5 rounded-xl bg-[#1b4332]/10 border border-[#1b4332]/30 text-xs font-semibold text-[#1b4332]">
 {tip.method}
 </span>
 )}
 {tip.food && (
 <span className="min-w-0 max-w-full px-2 py-0.5 rounded-xl bg-[#becfd7]/50 border border-[#07263c] text-xs font-semibold text-[#07263c]">
 {tip.food}
 </span>
 )}
 {tip.tempTime && (
 <span className="min-w-0 max-w-full px-2 py-0.5 rounded-xl bg-white border border-[#07263c] text-xs font-semibold text-[#07263c]">
 {tip.tempTime}
 </span>
 )}
 </div>
 <p className="text-sm text-[#07263c]">{tip.text}</p>
 {tip.linkedRecipeId && tip.linkedRecipeTitle && (
 <button
 type="button"
 onClick={() => {
 const found = recipes.find((r) => r.id === tip.linkedRecipeId);
 if (found) setViewingRecipe(found);
 }}
 className="inline-flex max-w-full min-w-0 text-left items-center gap-1 px-2.5 py-1 rounded-xl bg-[#becfd7]/40 border border-[#07263c] text-xs font-bold text-[#07263c] hover:bg-[#becfd7]/70 transition-smooth"
 >
 <span className="min-w-0 [overflow-wrap:anywhere]">Alternative Recipe: {tip.linkedRecipeTitle}</span>
 </button>
 )}
 </div>
 ))
 )}
 </div>
 </section>
 )}

 {/* Footer */}
 <footer className="mt-auto border-t border-[#d6d7d8] bg-[#f9f6f0] py-5 px-4 sm:px-6 lg:px-8 text-center sm:text-right text-xs text-[#07263c]/70">
 <div className="max-w-7xl mx-auto">
 <p className="font-medium text-[#07263c]">
 The Goodman Cookbook
 </p>
 </div>
 </footer>

 {/* Detail Modal */}
 {liveViewingRecipe && (
 <RecipeDetailModal
 key={liveViewingRecipe.id || liveViewingRecipe.title}
 recipe={liveViewingRecipe}
 onClose={() => setViewingRecipe(null)}
 onEdit={handleEditRecipe}
 onDelete={handleDeleteRecipe}
 onDiscussRecipe={(r) => {
 if (r.id) setTaggedRecipe({ id: r.id, title: r.title });
 setViewingRecipe(null);
 setActiveView('board');
 }}
 />
 )}

 {/* Add / Edit Recipe Modal */}
 {isAddEditModalOpen && (
 <RecipeModal
 recipe={editingRecipe}
 initialMode={editingMode}
 onClose={() => {
 setIsAddEditModalOpen(false);
 setEditingRecipe(null);
 }}
 onSaved={() => { /* Realtime subscription refreshes cookbook cards. */ }}
 onViewSaved={(saved) => {
   setPendingSavedRecipe(saved);
   setViewingRecipe(saved);
   setActiveView('recipes');
   setMobileExpanded(false);
 }}
 />
 )}
 </div>
 );
}

export default App;
