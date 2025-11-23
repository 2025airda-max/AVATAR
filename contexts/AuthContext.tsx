import React, { createContext, useState, useContext, useEffect, useCallback } from 'react';
import * as favoritesService from '../services/authService';
import * as imageDBService from '../services/imageDBService';
import type { UserFavorites } from '../types';

interface FavoritesContextType {
  favorites: UserFavorites;
  addFavorite: (imageUrl: string, category: 'photos' | 'avatars', folderId: string | 'root') => Promise<void>;
  removeFavorite: (imageUrl: string) => Promise<void>;
  isFavorite: (imageUrl: string) => boolean;
  createFolder: (category: 'photos' | 'avatars', folderName: string) => Promise<{ success: boolean, newFolderId?: string }>;
  renameFolder: (category: 'photos' | 'avatars', folderId: string, newName: string) => Promise<boolean>;
  deleteFolder: (category: 'photos' | 'avatars', folderId: string) => Promise<boolean>;
}

const FavoritesContext = createContext<FavoritesContextType | undefined>(undefined);

export const FavoritesProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [favorites, setFavorites] = useState<UserFavorites>({ 
    photos: { root: [], folders: [] },
    avatars: { root: [], folders: [] } 
  });
  const [favoriteMap, setFavoriteMap] = useState<Map<string, string>>(new Map()); // Map<src, id>

  useEffect(() => {
    const loadFavorites = () => {
      const savedFavorites = favoritesService.getFavorites();
      setFavorites(savedFavorites);
    };
    loadFavorites();
  }, []);

  // Effect to load all favorite image srcs into a map for fast checks
  useEffect(() => {
    const fetchFavorites = async () => {
        const { photos, avatars } = favorites;
        const allFavoriteIds = [
            ...(photos?.root || []), ...(photos?.folders || []).flatMap(f => f.images),
            ...(avatars?.root || []), ...(avatars?.folders || []).flatMap(f => f.images)
        ].filter(id => typeof id === 'string');

        const newMap = new Map<string, string>();
        await Promise.all(allFavoriteIds.map(async id => {
            const src = await imageDBService.getImage(id);
            if (src) newMap.set(src, id);
        }));
        setFavoriteMap(newMap);
    };
    fetchFavorites();
  }, [favorites]);

  const addFavorite = useCallback(async (imageUrl: string, category: 'photos' | 'avatars', folderId: string | 'root'): Promise<void> => {
    if (favoriteMap.has(imageUrl)) return;
    const imageId = await imageDBService.addImage(imageUrl);
    const { success, updatedFavorites } = favoritesService.addImageToFavorites(imageId, category, folderId);
    if (success && updatedFavorites) {
      setFavorites(updatedFavorites);
      setFavoriteMap(prev => new Map(prev).set(imageUrl, imageId));
    }
  }, [favoriteMap]);

  const removeFavorite = useCallback(async (imageUrl: string): Promise<void> => {
    const imageIdToRemove = favoriteMap.get(imageUrl);
    if (!imageIdToRemove) return;
    
    await imageDBService.removeImage(imageIdToRemove);
    const { success, updatedFavorites } = favoritesService.removeImageFromFavorites(imageIdToRemove);

    if (success && updatedFavorites) {
      setFavorites(updatedFavorites);
      setFavoriteMap(prev => {
        const newMap = new Map(prev);
        newMap.delete(imageUrl);
        return newMap;
      });
    }
  }, [favoriteMap]);

  const isFavorite = useCallback((imageUrl: string): boolean => {
    return favoriteMap.has(imageUrl);
  }, [favoriteMap]);

  const createFolder = useCallback(async (category: 'photos' | 'avatars', folderName: string): Promise<{ success: boolean, newFolderId?: string }> => {
    const { success, updatedFavorites, newFolder } = favoritesService.createFolder(category, folderName);
    if (success && updatedFavorites && newFolder) {
      setFavorites(updatedFavorites);
      return { success: true, newFolderId: newFolder.id };
    }
    return { success: false };
  }, []);

  const renameFolder = useCallback(async (category: 'photos' | 'avatars', folderId: string, newName: string): Promise<boolean> => {
    const { success, updatedFavorites } = favoritesService.renameFolder(category, folderId, newName);
    if (success && updatedFavorites) {
      setFavorites(updatedFavorites);
    }
    return success;
  }, []);

  const deleteFolder = useCallback(async (category: 'photos' | 'avatars', folderId: string): Promise<boolean> => {
    const { success, updatedFavorites } = favoritesService.deleteFolder(category, folderId);
    if (success && updatedFavorites) {
      setFavorites(updatedFavorites);
    }
    return success;
  }, []);

  const value = {
    favorites,
    addFavorite,
    removeFavorite,
    isFavorite,
    createFolder,
    renameFolder,
    deleteFolder,
  };

  return <FavoritesContext.Provider value={value}>{children}</FavoritesContext.Provider>;
};

export const useFavorites = (): FavoritesContextType => {
  const context = useContext(FavoritesContext);
  if (context === undefined) {
    throw new Error('useFavorites must be used within a FavoritesProvider');
  }
  return context;
};