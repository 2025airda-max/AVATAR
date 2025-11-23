import type { UserFavorites, FavoritesFolder } from '../types';

const FAVORITES_KEY = 'setka_favorites';

const migrateFavorites = (favs: any): UserFavorites => {
    if (!favs) {
        return {
            photos: { root: [], folders: [] },
            avatars: { root: [], folders: [] },
        };
    }
    if (!favs.photos) favs.photos = { root: [], folders: [] };
    if (!favs.avatars) favs.avatars = { root: [], folders: [] };
    if (!favs.photos.root) favs.photos.root = [];
    if (!favs.photos.folders) favs.photos.folders = [];
    if (!favs.avatars.root) favs.avatars.root = [];
    if (!favs.avatars.folders) favs.avatars.folders = [];
    return favs as UserFavorites;
};

export const getFavorites = (): UserFavorites => {
  try {
    const favsJson = localStorage.getItem(FAVORITES_KEY);
    const favs = favsJson ? JSON.parse(favsJson) : null;
    return migrateFavorites(favs);
  } catch (error) {
    console.error("Error parsing favorites from localStorage", error);
    return migrateFavorites(null);
  }
};

const saveFavorites = (favs: UserFavorites): void => {
  try {
    localStorage.setItem(FAVORITES_KEY, JSON.stringify(favs));
  } catch (error) {
    console.error("Failed to save favorites to localStorage. Quota may be exceeded.", error);
    alert("Ошибка: Не удалось сохранить данные. Возможно, хранилище браузера переполнено.");
  }
};

// --- Favorites Management ---
export const addImageToFavorites = (imageId: string, category: 'photos' | 'avatars', folderId: string | 'root'): { success: boolean; updatedFavorites: UserFavorites | null } => {
    const favs = getFavorites();
    const favCategory = favs[category];

    if (folderId === 'root') {
        favCategory.root.push(imageId);
    } else {
        const folder = favCategory.folders.find((f: FavoritesFolder) => f.id === folderId);
        if (folder) {
            folder.images.push(imageId);
        } else {
            return { success: false, updatedFavorites: null };
        }
    }
    
    saveFavorites(favs);
    return { success: true, updatedFavorites: favs };
};

export const removeImageFromFavorites = (imageId: string): { success: boolean; updatedFavorites: UserFavorites | null } => {
    const favs = getFavorites();
    let removed = false;

    (['photos', 'avatars'] as const).forEach(category => {
        const favCategory = favs[category];
        if (!favCategory) return;
        
        const rootIndex = favCategory.root.indexOf(imageId);
        if (rootIndex > -1) {
            favCategory.root.splice(rootIndex, 1);
            removed = true;
        }
        
        favCategory.folders?.forEach((folder: FavoritesFolder) => {
            const imageIndex = folder.images.indexOf(imageId);
            if (imageIndex > -1) {
                folder.images.splice(imageIndex, 1);
                removed = true;
            }
        });
    });

    if (removed) {
        saveFavorites(favs);
        return { success: true, updatedFavorites: favs };
    }
    
    return { success: true, updatedFavorites: favs };
};

export const createFolder = (category: 'photos' | 'avatars', folderName: string): { success: boolean; updatedFavorites: UserFavorites | null; newFolder?: FavoritesFolder } => {
    const favs = getFavorites();
    const newFolder: FavoritesFolder = {
        id: `folder_${Date.now()}`,
        name: folderName,
        images: []
    };
    favs[category].folders.push(newFolder);
    saveFavorites(favs);
    return { success: true, updatedFavorites: favs, newFolder };
};

export const renameFolder = (category: 'photos' | 'avatars', folderId: string, newName: string): { success: boolean; updatedFavorites: UserFavorites | null } => {
    const favs = getFavorites();
    const folder = favs[category].folders.find(f => f.id === folderId);
    if (folder) {
        folder.name = newName;
        saveFavorites(favs);
        return { success: true, updatedFavorites: favs };
    }
    return { success: false, updatedFavorites: null };
};

export const deleteFolder = (category: 'photos' | 'avatars', folderId: string): { success: boolean; updatedFavorites: UserFavorites | null } => {
    const favs = getFavorites();
    favs[category].folders = favs[category].folders.filter(f => f.id !== folderId);
    saveFavorites(favs);
    return { success: true, updatedFavorites: favs };
};