
import React from 'react';

interface CreditsDisplayProps {
  onFavoritesClick: () => void;
  onHomeClick: () => void;
}

const FavoritesIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
        <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
    </svg>
);

const HomeIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
    </svg>
);

export const CreditsDisplay: React.FC<CreditsDisplayProps> = ({ onFavoritesClick, onHomeClick }) => {
  return (
    <div className="fixed top-4 right-4 z-50 flex items-center gap-2 bg-brand-secondary/50 backdrop-blur-sm p-2 rounded-lg border border-brand-secondary">
        <button
            onClick={onHomeClick}
            title="Меню"
            className="p-1 text-brand-text-secondary hover:text-brand-accent transition-colors"
        >
            <HomeIcon />
        </button>
        <div className="w-px h-4 bg-brand-text-secondary/30"></div>
        <button
            onClick={onFavoritesClick}
            title="Избранное"
            className="p-1 text-brand-text-secondary hover:text-brand-accent transition-colors"
        >
            <FavoritesIcon />
        </button>
    </div>
  );
};
