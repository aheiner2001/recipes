import React, { useState, useEffect } from 'react';
import { Recipe, RECIPE_CATEGORIES, DiscussionPost, CookingTip } from './types/recipe';
import {
 subscribeToRecipes,
 toggleFavorite,
 deleteRecipe,
 createRecipe,
 subscribeToDiscussion,
 addDiscussionPost,
 deleteDiscussionPost,
 subscribeToCookingTips,
 addCookingTip,
 getSavedAuthorNames,
 saveAuthorName
} from './services/recipeService';
import { INITIAL_SAMPLE_RECIPES } from './data/sampleRecipes';
import { RecipeCard } from './components/RecipeCard';
import { RecipeModal } from './components/RecipeModal';
import { RecipeDetailModal } from './components/RecipeDetailModal';
import {
 Plus,
 Search,
 BookOpen,
 Heart,
 Sparkles,
 Utensils,
 Share2,
 ChefHat,
 MessageSquare,
 Send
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
 const [viewingRecipe, setViewingRecipe] = useState<Recipe | null>(null);

 // Kitchen Board state
 const [activeView, setActiveView] = useState<'recipes' | 'board' | 'tips'>('recipes');
 const [posts, setPosts] = useState<DiscussionPost[]>([]);
 const [boardAuthor, setBoardAuthor] = useState(getSavedAuthorNames()[0] || '');
 const [boardText, setBoardText] = useState('');
 const [taggedRecipe, setTaggedRecipe] = useState<{ id: string; title: string } | null>(null);

 // Cooking Tips state
 const [cookingTips, setCookingTips] = useState<CookingTip[]>([]);
 const [isScrolled, setIsScrolled] = useState(false);
 const [mobileExpanded, setMobileExpanded] = useState(false);

 useEffect(() => {
 const onScroll = () => {
 const y = window.scrollY;
 setIsScrolled((prev) => {
 if (!prev && y > 120) return true;
 if (prev && y < 20) {
 setMobileExpanded(false);
 return false;
 }
 return prev;
 });
 };
 window.addEventListener('scroll', onScroll, { passive: true });
 return () => window.removeEventListener('scroll', onScroll);
 }, []);
 const [tipAuthor, setTipAuthor] = useState(getSavedAuthorNames()[0] || '');
 const [tipText, setTipText] = useState('');
 const [tipMethod, setTipMethod] = useState('');
 const [tipFood, setTipFood] = useState('');
 const [tipTempTime, setTipTempTime] = useState('');
 const [tipLinkedRecipeId, setTipLinkedRecipeId] = useState('');

 useEffect(() => {
 const unsub = subscribeToDiscussion(setPosts);
 const unsubTips = subscribeToCookingTips(setCookingTips);
 const renderViewSwitcher = () => (
 <div className="flex flex-wrap items-center gap-2">
 <button
 type="button"
 onClick={() => setActiveView('recipes')}
 className={`inline-flex items-center gap-2 px-3.5 sm:px-4 py-2 rounded-xl border text-xs font-bold uppercase tracking-wider transition-smooth ${
 activeView === 'recipes'
 ? 'bg-[#07263c] text-[#ffffff] border-[#07263c] border-b-2 border-b-[#c85a3a]'
 : 'bg-[#f9f6f0] text-[#07263c] border-[#d6d7d8] hover:border-[#07263c]'
 }`}
 >
 Recipes ({recipes.length})
 </button>
 <button
 type="button"
 onClick={() => setActiveView('board')}
 className={`inline-flex items-center gap-2 px-3.5 sm:px-4 py-2 rounded-xl border text-xs font-bold uppercase tracking-wider transition-smooth ${
 activeView === 'board'
 ? 'bg-[#07263c] text-[#ffffff] border-[#07263c] border-b-2 border-b-[#c85a3a]'
 : 'bg-[#f9f6f0] text-[#07263c] border-[#d6d7d8] hover:border-[#07263c]'
 }`}
 >
 <MessageSquare className="w-3.5 h-3.5" />
 <span>Kitchen Board ({posts.length})</span>
 </button>
 <button
 type="button"
 onClick={() => setActiveView('tips')}
 className={`inline-flex items-center gap-2 px-3.5 sm:px-4 py-2 rounded-xl border text-xs font-bold uppercase tracking-wider transition-smooth ${
 activeView === 'tips'
 ? 'bg-[#1b4332] text-[#ffffff] border-[#1b4332] border-b-2 border-b-[#c85a3a]'
 : 'bg-[#f9f6f0] text-[#1b4332] border-[#d6d7d8] hover:border-[#1b4332]'
 }`}
 >
 <Sparkles className="w-3.5 h-3.5" />
 <span>Cooking Tips ({cookingTips.length})</span>
 </button>
 </div>
 );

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
 let hasSeeded = false;
 const unsubscribe = subscribeToRecipes(async (items) => {
 // If the database is completely empty on initial fetch, seed with starter recipes
 if (items.length === 0 && !hasSeeded) {
 hasSeeded = true;
 try {
 for (const sample of INITIAL_SAMPLE_RECIPES) {
 await createRecipe(sample);
 }
 } catch (e) {
 console.warn('Could not auto-seed sample recipes:', e);
 }
 }
 setRecipes(items);
 setLoading(false);
 });

 // Teardown listener to prevent leaks
 return () => unsubscribe();
 }, []);

 // Handle open editor
 const handleEditRecipe = (recipeToEdit: Recipe) => {
 setViewingRecipe(null);
 setEditingRecipe(recipeToEdit);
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

    if (selectedCategory === 'Family Favorites' && !r.isFavorite) {
      return false;
    } else if (selectedCategory !== 'All Recipes' && selectedCategory !== 'Family Favorites') {
      if (r.category !== selectedCategory) return false;
    }

    if (reviewFilter === 'cheap-easy') {
      if (!r.review || r.review.ease < 4 || r.review.price < 4) return false;
    } else if (reviewFilter === 'quick') {
      if (!r.review || r.review.time < 4) return false;
    } else if (reviewFilter === 'takes-time') {
      if (!r.review || r.review.time > 2) return false;
    }

 if (searchQuery.trim()) {
 const q = searchQuery.toLowerCase();
 const inTitle = r.title.toLowerCase().includes(q);
 const inSubtitle = r.subtitle?.toLowerCase().includes(q);
 const inContributor = r.contributorName?.toLowerCase().includes(q);
 const inStory = r.storyNote?.toLowerCase().includes(q);
 const inIngredients = r.ingredients.some((ing) => ing.toLowerCase().includes(q));

 return inTitle || inSubtitle || inContributor || inStory || inIngredients;
 }

 return true;
 });

 const renderViewSwitcher = () => (
 <div className="flex flex-wrap items-center gap-2">
 <button
 type="button"
 onClick={() => setActiveView('recipes')}
 className={`inline-flex items-center gap-2 px-3.5 sm:px-4 py-2 rounded-xl border text-xs font-bold uppercase tracking-wider transition-smooth ${
 activeView === 'recipes'
 ? 'bg-[#07263c] text-[#ffffff] border-[#07263c] border-b-2 border-b-[#c85a3a]'
 : 'bg-[#f9f6f0] text-[#07263c] border-[#d6d7d8] hover:border-[#07263c]'
 }`}
 >
 Recipes ({recipes.length})
 </button>
 <button
 type="button"
 onClick={() => setActiveView('board')}
 className={`inline-flex items-center gap-2 px-3.5 sm:px-4 py-2 rounded-xl border text-xs font-bold uppercase tracking-wider transition-smooth ${
 activeView === 'board'
 ? 'bg-[#07263c] text-[#ffffff] border-[#07263c] border-b-2 border-b-[#c85a3a]'
 : 'bg-[#f9f6f0] text-[#07263c] border-[#d6d7d8] hover:border-[#07263c]'
 }`}
 >
 <MessageSquare className="w-3.5 h-3.5" />
 <span>Kitchen Board ({posts.length})</span>
 </button>
 <button
 type="button"
 onClick={() => setActiveView('tips')}
 className={`inline-flex items-center gap-2 px-3.5 sm:px-4 py-2 rounded-xl border text-xs font-bold uppercase tracking-wider transition-smooth ${
 activeView === 'tips'
 ? 'bg-[#1b4332] text-[#ffffff] border-[#1b4332] border-b-2 border-b-[#c85a3a]'
 : 'bg-[#f9f6f0] text-[#1b4332] border-[#d6d7d8] hover:border-[#1b4332]'
 }`}
 >
 <Sparkles className="w-3.5 h-3.5" />
 <span>Cooking Tips ({cookingTips.length})</span>
 </button>
 </div>
 );

 return (
 <div className="min-h-screen bg-[#ffffff] text-[#07263c] flex flex-col selection:bg-[#becfd7] selection:text-[#07263c]">
 {/* Warm Terracotta Top Accent Line */}
 <div className="h-[3px] w-full bg-[#c85a3a]" />
 {/* Main Header */}
 <header className="sticky top-0 z-30 bg-[#ffffff]/95 backdrop-blur-md border-b-2 border-[#07263c] transition-smooth">
 <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2.5 sm:py-5 flex flex-col md:flex-row md:items-center md:justify-between gap-2.5 sm:gap-4">
 {/* Logo & Branding + Compact Mobile Add Button when scrolled */}
 <div className="flex items-center justify-between gap-2">
 <div className="flex items-center space-x-3 sm:space-x-4 min-w-0">
 <div className="w-9 h-9 sm:w-12 sm:h-12 rounded-xl border border-[#d6d7d8] bg-[#07263c] text-white flex items-center justify-center shrink-0">
 <ChefHat className="w-5 h-5 sm:w-7 sm:h-7" />
 </div>
 <div className="min-w-0">
 <h1 className="text-lg sm:text-3xl font-serif font-bold text-[#07263c] tracking-tight truncate">
 The Goodman Cookbook
 </h1>
 <p className="hidden sm:block text-xs sm:text-sm text-[#07263c]/70 font-medium">
 Collected recipes, notes & kitchen tips
 </p>
 </div>
 </div>
 {isScrolled && (
 <div className="md:hidden flex items-center gap-1.5 shrink-0">
 <button
 type="button"
 onClick={() => setMobileExpanded((v) => !v)}
 className="px-2.5 py-1.5 rounded-xl border border-[#d6d7d8] bg-[#f9f6f0] text-[#07263c] font-semibold text-xs shrink-0"
 >
 {mobileExpanded ? 'Hide' : 'Filters'}
 </button>
 <button
 onClick={() => {
 setEditingRecipe(null);
 setIsAddEditModalOpen(true);
 }}
 className="px-3 py-1.5 rounded-xl bg-[#07263c] text-white font-semibold text-xs flex items-center gap-1 shrink-0"
 >
 <Plus className="w-4 h-4 stroke-[2.5]" />
 <span>Add</span>
 </button>
 </div>
 )}
 </div>

 {/* Quick Actions Bar */}
 <div className={`${isScrolled && !mobileExpanded ? 'hidden md:flex' : 'flex'} items-center space-x-3 self-stretch md:self-auto`}>
 {/* Search Box */}
 <div className="relative flex-1 md:w-64">
 <Search className="w-4 h-4 text-[#07263c]/50 absolute left-3.5 top-1/2 -translate-y-1/2" />
 <input
 type="text"
 placeholder="Search ingredients, names..."
 value={searchQuery}
 onChange={(e) => setSearchQuery(e.target.value)}
 className="w-full pl-9 pr-4 py-2.5 rounded-xl bg-white border border-[#07263c] text-xs sm:text-sm text-[#07263c] placeholder-[#07263c]/50 focus:outline-none focus:ring-2 focus:ring-[#07263c] "
 />
 </div>

 {/* Add Recipe Button (Big & Obvious for Parents) */}
 <button
 onClick={() => {
 setEditingRecipe(null);
 setIsAddEditModalOpen(true);
 }}
 className="px-5 py-2.5 rounded-xl bg-[#07263c] hover:bg-[#0b3959] active:scale-95 text-white font-semibold text-sm sm:text-base flex items-center space-x-2 hover: transition-smooth shrink-0"
 >
 <Plus className="w-5 h-5 stroke-[2.5]" />
 <span>Add Recipe</span>
 </button>
 </div>
 </div>

 {/* Nav Switcher inside Header */}
 <div className={`${isScrolled && !mobileExpanded ? 'hidden md:flex' : 'flex'} max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-3 flex-wrap items-center justify-between gap-2`}>
 {renderViewSwitcher()}
 </div>

 {/* Categories Bar */}
 {activeView === 'recipes' && (
 <div className={`${isScrolled && !mobileExpanded ? 'hidden md:flex' : 'flex'} max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-3 pt-1 flex-wrap items-center gap-2`}>
 {RECIPE_CATEGORIES.map((cat) => {
 const isActive = selectedCategory === cat && !onlyFavorites;
 return (
 <button
 key={cat}
 onClick={() => {
 setSelectedCategory(cat);
 setOnlyFavorites(false);
 }}
 className={`px-3 py-1.5 sm:px-4 sm:py-2 rounded-xl border text-xs sm:text-sm font-semibold whitespace-nowrap transition-smooth shrink-0 ${
 isActive
 ? 'bg-[#07263c] text-white border-[#07263c]'
 : 'bg-[#f9f6f0] hover:border-[#07263c] text-[#07263c] border-[#d6d7d8]'
 }`}
 >
 {cat}
 </button>
 );
 })}

        <div className="h-6 w-px bg-[#07263c]/20 shrink-0 mx-1" />

        {/* Optional Meal Review Filters */}
        {[
          { id: 'cheap-easy', label: 'Cheap & Easy' },
          { id: 'quick', label: 'Quick' },
          { id: 'takes-time', label: 'Takes Time' },
        ].map((f) => {
          const active = reviewFilter === f.id;
          return (
            <button
              key={f.id}
              onClick={() => setReviewFilter(active ? 'all' : (f.id as typeof reviewFilter))}
              className={`px-3 py-2 rounded-xl border text-xs font-semibold whitespace-nowrap transition-smooth shrink-0 ${
                active
                  ? 'bg-[#1b4332] text-white border-[#1b4332]'
                  : 'bg-[#f9f6f0] hover:border-[#07263c] text-[#07263c] border-[#d6d7d8]'
              }`}
            >
              {f.label}
            </button>
          );
        })}

        <div className="h-6 w-px bg-[#07263c]/20 shrink-0 mx-1" />

        {/* Quick Favorites Pill */}
 <button
 onClick={() => setOnlyFavorites(!onlyFavorites)}
 className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap transition-smooth shrink-0 flex items-center space-x-1.5 ${
 onlyFavorites
 ? 'bg-[#07263c] text-white '
 : 'bg-white hover:bg-[#f8fafb] text-[#07263c] border border-[#07263c]'
 }`}
 >
 <Heart className={`w-3.5 h-3.5 ${onlyFavorites ? 'fill-current' : ''}`} />
 <span>Favorites ({recipes.filter((r) => r.isFavorite).length})</span>
 </button>
 </div>
 )}
 </header>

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
 <section className="flex-1 max-w-3xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6">
 <div className="bg-[#f8fafb] border border-[#d6d7d8] rounded-xl flex flex-col h-[65vh] min-h-[420px]">
 {/* Chat Header */}
 <div className="px-4 py-3 border-b-2 border-[#07263c] bg-[#ffffff] flex flex-wrap items-center justify-between gap-2">
 <div className="flex items-center gap-2">
 <MessageSquare className="w-4 h-4 text-[#07263c]" />
 <h2 className="text-sm font-bold uppercase tracking-wider text-[#07263c]">
 Kitchen Chat
 </h2>
 </div>
 {recipes.length > 0 && (
 <select
 value={taggedRecipe?.id || ''}
 onChange={(e) => {
 const found = recipes.find((r) => r.id === e.target.value);
 setTaggedRecipe(found?.id ? { id: found.id, title: found.title } : null);
 }}
 className="px-2.5 py-1 rounded-xl bg-white border border-[#07263c] text-xs text-[#07263c]"
 >
 <option value="">Tag a recipe (optional)</option>
 {recipes.map((r) => (
 <option key={r.id} value={r.id}>{r.title}</option>
 ))}
 </select>
 )}
 </div>

 {/* Chat Messages */}
 <div className="flex-1 overflow-y-auto p-4 space-y-3 flex flex-col-reverse">
 {posts.length === 0 ? (
 <p className="text-sm text-[#07263c]/60 italic text-center my-auto">
 No messages yet. Say hello or ask a cooking question!
 </p>
 ) : (
 posts.map((post) => {
 const isMe = boardAuthor.trim() && post.author.toLowerCase() === boardAuthor.trim().toLowerCase();
 return (
 <div key={post.id} className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}>
 <div
 className={`max-w-[82%] px-3.5 py-2.5 rounded-xl border border-[#d6d7d8] space-y-1.5 ${
 isMe ? 'bg-[#07263c] text-[#ffffff]' : 'bg-white text-[#07263c]'
 }`}
 >
 <div className="flex items-center justify-between gap-4 text-[11px]">
 <span className={`font-bold ${isMe ? 'text-[#becfd7]' : 'text-[#07263c]'}`}>
 {post.author}
 </span>
 <div className="flex items-center gap-2">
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
 <p className="text-sm leading-relaxed">{post.text}</p>
 {post.recipeId && post.recipeTitle && (
 <button
 type="button"
 onClick={() => {
 const found = recipes.find((r) => r.id === post.recipeId);
 if (found) setViewingRecipe(found);
 }}
 className="inline-flex items-center gap-1 px-2 py-0.5 rounded-xl bg-[#becfd7] border border-[#07263c] text-[11px] font-bold text-[#07263c] hover:bg-[#07263c] hover:text-white transition-smooth"
 >
 Recipe: {post.recipeTitle}
 </button>
 )}
 </div>
 </div>
 );
 })
 )}
 </div>

 {/* Chat Composer */}
 <form onSubmit={handleAddBoardPost} className="p-3 border-t-2 border-[#07263c] bg-[#ffffff] space-y-2">
 {taggedRecipe && (
 <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-xl bg-[#becfd7]/30 border border-[#07263c] text-xs font-bold text-[#07263c]">
 <span>Tagged: {taggedRecipe.title}</span>
 <button type="button" onClick={() => setTaggedRecipe(null)} className="text-[#07263c] hover:underline">
 ×
 </button>
 </div>
 )}
 <div className="flex flex-col sm:flex-row gap-2">
 <input
 type="text"
 placeholder="Your name"
 value={boardAuthor}
 onChange={(e) => setBoardAuthor(e.target.value)}
 className="sm:w-32 px-3 py-2 rounded-xl bg-white border border-[#d6d7d8] text-sm text-[#07263c] focus:outline-none focus:border-[#07263c]"
 />
 <input
 type="text"
 placeholder="Type a message..."
 value={boardText}
 onChange={(e) => setBoardText(e.target.value)}
 className="flex-1 px-3 py-2 rounded-xl bg-white border border-[#d6d7d8] text-sm text-[#07263c] focus:outline-none focus:border-[#07263c]"
 />
 <button
 type="submit"
 disabled={!boardText.trim()}
 className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#07263c] border border-[#d6d7d8] text-white text-sm font-bold hover:bg-[#0b3959] disabled:opacity-50 transition-smooth"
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
 <section className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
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
 className="px-3 py-1.5 rounded-xl bg-white border border-[#07263c] text-xs text-[#07263c] focus:outline-none focus:border-[#07263c]"
 />
 <input
 type="text"
 placeholder="Food (e.g. Chicken)"
 value={tipFood}
 onChange={(e) => setTipFood(e.target.value)}
 className="px-3 py-1.5 rounded-xl bg-white border border-[#07263c] text-xs text-[#07263c] focus:outline-none focus:border-[#07263c]"
 />
 <input
 type="text"
 placeholder="Temp / Time (e.g. 400°F · 18m)"
 value={tipTempTime}
 onChange={(e) => setTipTempTime(e.target.value)}
 className="px-3 py-1.5 rounded-xl bg-white border border-[#07263c] text-xs text-[#07263c] focus:outline-none focus:border-[#07263c]"
 />
 </div>
 <div className="flex flex-col sm:flex-row gap-2">
 <input
 type="text"
 placeholder="Your name"
 value={tipAuthor}
 onChange={(e) => setTipAuthor(e.target.value)}
 className="sm:w-32 px-3 py-2 rounded-xl bg-white border border-[#d6d7d8] text-sm text-[#07263c] focus:outline-none focus:border-[#07263c]"
 />
 <input
 type="text"
 placeholder="Share a tip or alternative..."
 value={tipText}
 onChange={(e) => setTipText(e.target.value)}
 className="flex-1 px-3 py-2 rounded-xl bg-white border border-[#d6d7d8] text-sm text-[#07263c] focus:outline-none focus:border-[#07263c]"
 />
 <button
 type="submit"
 disabled={!tipText.trim()}
 className="px-4 py-2 rounded-xl bg-[#c85a3a] text-white text-sm font-bold hover:bg-[#b0482a] disabled:opacity-50 transition-smooth"
 >
 Add Tip
 </button>
 </div>
 {recipes.length > 0 && (
 <select
 value={tipLinkedRecipeId}
 onChange={(e) => setTipLinkedRecipeId(e.target.value)}
 className="w-full px-3 py-1.5 rounded-xl bg-white border border-[#07263c]/60 text-xs text-[#07263c]"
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
 <div key={tip.id} className="p-4 rounded-xl bg-[#f8fafb] border border-[#d6d7d8] space-y-2">
 <div className="flex flex-wrap items-center gap-1.5">
 <span className="text-xs font-bold text-[#c85a3a] mr-1">{tip.author}</span>
 {tip.method && (
 <span className="px-2 py-0.5 rounded-xl bg-[#1b4332]/10 border border-[#1b4332]/30 text-xs font-semibold text-[#1b4332]">
 {tip.method}
 </span>
 )}
 {tip.food && (
 <span className="px-2 py-0.5 rounded-xl bg-[#becfd7]/50 border border-[#07263c] text-xs font-semibold text-[#07263c]">
 {tip.food}
 </span>
 )}
 {tip.tempTime && (
 <span className="px-2 py-0.5 rounded-xl bg-white border border-[#07263c] text-xs font-semibold text-[#07263c]">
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
 className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-[#becfd7]/40 border border-[#07263c] text-xs font-bold text-[#07263c] hover:bg-[#becfd7]/70 transition-smooth"
 >
 Alternative Recipe: {tip.linkedRecipeTitle}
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
 {viewingRecipe && (
 <RecipeDetailModal
 recipe={viewingRecipe}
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
 onClose={() => {
 setIsAddEditModalOpen(false);
 setEditingRecipe(null);
 }}
 onSaved={() => {
 // Updated via Firestore realtime onSnapshot automatically
 }}
 />
 )}
 </div>
 );
}

export default App;
