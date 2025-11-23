
import React, { useState, useRef, MouseEvent, useEffect } from 'react';
import { GeneratedImage } from '../types';
import { ToggleSwitch } from './ToggleSwitch';

interface ImageModalProps {
  image: GeneratedImage;
  onClose: () => void;
  onDownload: (src: string) => void;
  onRegenerate: (id: string) => void;
  onDelete: (id: string) => void;
  isFavorite: boolean;
  onAddToFavorites: (imageSrc: string) => void;
  onRemoveFromFavorites: (imageSrc: string) => void;
  showRegenerate?: boolean;
  isInteractive?: boolean; // Kept for compatibility but functionality is now default
}

const DownloadIcon = () => <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" /></svg>;
const RegenerateIcon = () => <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h5M20 20v-5h-5M4 4l16 16" transform="rotate(90 12 12)"/></svg>;
const DeleteIcon = () => <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>;
const CloseIcon = () => <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8" fill="none" viewBox="0 0 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>;
const StarIcon = ({ isFavorite }: { isFavorite: boolean }) => (
    <svg xmlns="http://www.w3.org/2000/svg" className={`h-6 w-6 ${isFavorite ? 'text-yellow-400' : 'text-brand-text-primary'}`} viewBox="0 0 20 20" fill="currentColor">
        <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
    </svg>
);

const ZoomInIcon = () => <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0zM10 7v3m0 0v3m0-3h3m-3 0H7" /></svg>;
const ZoomOutIcon = () => <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0zM13 10H7" /></svg>;


export const ImageModal: React.FC<ImageModalProps> = ({ image, onClose, onDownload, onRegenerate, onDelete, isFavorite, onAddToFavorites, onRemoveFromFavorites, showRegenerate = true }) => {
  if (!image.src) return null;
  
  const [scale, setScale] = useState(1);
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const dragStartRef = useRef({ x: 0, y: 0 });
  const [isPromptVisible, setIsPromptVisible] = useState(false);

  useEffect(() => {
    setScale(1);
    setPosition({ x: 0, y: 0 });
  }, [image.src]);


  const handleDelete = () => {
    onDelete(image.id);
    onClose();
  };

  const handleFavoriteClick = () => {
    if (isFavorite) {
        onRemoveFromFavorites(image.src!);
    } else {
        onAddToFavorites(image.src!);
    }
  }
  
  const handleZoomIn = (e: React.MouseEvent) => {
    e.stopPropagation();
    setScale(s => Math.min(5, s + 0.2));
  };

  const handleZoomOut = (e: React.MouseEvent) => {
    e.stopPropagation();
    setScale(s => Math.max(0.2, s - 0.2));
  };

  const handleResetZoom = (e: React.MouseEvent) => {
    e.stopPropagation();
    setScale(1);
    setPosition({ x: 0, y: 0 });
  };

  const handleMouseDown = (e: MouseEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(true);
    dragStartRef.current = { x: e.clientX - position.x, y: e.clientY - position.y };
  };

  const handleMouseMove = (e: MouseEvent<HTMLDivElement>) => {
    if (!isDragging) return;
    e.preventDefault();
    setPosition({
      x: e.clientX - dragStartRef.current.x,
      y: e.clientY - dragStartRef.current.y
    });
  };

  const handleMouseUpOrLeave = () => {
    setIsDragging(false);
  };

  return (
    <div 
      className="fixed inset-0 bg-black bg-opacity-80 backdrop-blur-sm z-50 flex justify-center items-center p-4 transition-opacity duration-300"
      onClick={onClose}
    >
      <div 
        className="bg-brand-secondary rounded-lg shadow-2xl w-full max-w-4xl max-h-full flex flex-col relative"
        onClick={(e) => e.stopPropagation()}
      >
        <button onClick={onClose} className="absolute -top-4 -right-4 text-white bg-brand-primary rounded-full p-2 z-10 hover:bg-slate-600 transition-colors" title="Закрыть">
            <CloseIcon />
        </button>
        <div
            className="flex-grow p-4 flex items-center justify-center relative overflow-hidden min-h-[400px]"
            style={{ cursor: isDragging ? 'grabbing' : 'grab' }}
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUpOrLeave}
            onMouseLeave={handleMouseUpOrLeave}
        >
             <div className="relative inline-block">
                <img 
                    src={image.src} 
                    alt={image.prompt} 
                    className="rounded-md"
                    style={{ 
                        transform: `translate(${position.x}px, ${position.y}px) scale(${scale})`, 
                        transition: isDragging ? 'none' : 'transform 0.1s ease-out',
                        willChange: 'transform',
                        maxWidth: 'none',
                        maxHeight: '70vh',
                        objectFit: 'contain'
                    }}
                    onDragStart={(e) => e.preventDefault()}
                />
                <button
                    onClick={handleFavoriteClick}
                    title={isFavorite ? "Убрать из избранного" : "Добавить в избранное"}
                    className="absolute top-2 right-2 z-10 p-2 bg-black/50 text-white rounded-full hover:bg-black/70 transition-colors"
                >
                    <StarIcon isFavorite={isFavorite} />
                </button>
            </div>

            <div className="absolute bottom-4 left-1/2 transform -translate-x-1/2 flex items-center gap-2 bg-black/60 backdrop-blur-sm p-2 rounded-full z-20 border border-white/10">
                <button onClick={handleZoomOut} className="p-1 text-white hover:text-brand-accent transition-colors" title="Уменьшить">
                    <ZoomOutIcon />
                </button>
                <button 
                    onClick={handleResetZoom} 
                    className="text-white text-xs font-mono min-w-[4ch] text-center hover:text-brand-accent hover:bg-white/10 rounded px-1 py-0.5 transition-colors" 
                    title="Сбросить масштаб (100%)"
                >
                    {Math.round(scale * 100)}%
                </button>
                <button onClick={handleZoomIn} className="p-1 text-white hover:text-brand-accent transition-colors" title="Увеличить">
                    <ZoomInIcon />
                </button>
            </div>
        </div>
        <div className="flex-shrink-0 p-4 bg-brand-secondary/50 border-t border-brand-primary/50">
          {image.error && (
            <div className="mb-4 p-3 bg-red-900/50 text-red-300 border border-red-700/50 rounded-md">
              <p className="font-semibold text-red-200">Ошибка генерации</p>
              <p className="text-sm">{image.error}</p>
            </div>
          )}
          
          <div className="mb-4">
            <ToggleSwitch 
                label="Показать текстовый промпт" 
                enabled={isPromptVisible} 
                onChange={setIsPromptVisible} 
            />
            {isPromptVisible && (
                <p className="text-sm text-brand-text-secondary mt-2 p-2 bg-brand-primary/30 rounded">{image.prompt}</p>
            )}
          </div>

          <div className="flex justify-center items-center gap-4">
             <button onClick={() => onDownload(image.src!)} title="Скачать" className="flex items-center gap-2 text-sm bg-slate-600 hover:bg-slate-500 text-brand-text-primary font-semibold py-2 px-4 rounded-md transition-colors"><DownloadIcon /><span>Скачать</span></button>
             {showRegenerate && (
                <button 
                    onClick={() => onRegenerate(image.id)} 
                    title="Перегенерировать"
                    className="flex items-center gap-2 text-sm bg-slate-600 hover:bg-slate-500 text-brand-text-primary font-semibold py-2 px-4 rounded-md transition-colors"
                >
                    <RegenerateIcon /><span>Заново</span>
                </button>
             )}
             <button onClick={handleDelete} title="Удалить" className="flex items-center gap-2 text-sm bg-red-800 hover:bg-red-700 text-brand-text-primary font-semibold py-2 px-4 rounded-md transition-colors"><DeleteIcon /><span>Удалить</span></button>
          </div>
        </div>
      </div>
    </div>
  );
};
