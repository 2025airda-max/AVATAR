
import React, { useState, useCallback, useRef, useEffect } from 'react';
import { SelectInput } from './components/SelectInput';
import { ImageGallery } from './components/ImageGallery';
import { ImageModal } from './components/ImageModal';
import { ToggleSwitch } from './components/ToggleSwitch';
import { AddToFavoritesModal } from './components/AddToFavoritesModal';
import { FavoritesPickerModal } from './components/FavoritesPickerModal';
import { ImageFile, OutputMode, GeneratedImage, ResolutionOption, ShotType, ClothingOption, AdapterBackgroundOption } from './types';
import { RESOLUTION_OPTIONS, VARIATION_PROMPTS, BASE_PROMPT, RESOLUTION_PROMPT_MAP, SHOT_TYPE_OPTIONS, SHOT_TYPE_PROMPT_MAP, CLOTHING_OPTIONS, CLOTHING_PROMPT_MAP, ADAPTER_BACKGROUND_OPTIONS, ADAPTER_BACKGROUND_PROMPT_MAP } from './constants';
import { generatePortrait } from './services/geminiService';
import { useFavorites } from './contexts/AuthContext';
import { FileUpload } from './components/FileUpload';

const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

const HomeIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
    </svg>
);

const UploadIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 text-brand-text-secondary" fill="none" viewBox="0 0 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
    </svg>
);

const CloseIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
    </svg>
);

const StarIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
        <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
    </svg>
);

const getAspectRatio = (resolution: ResolutionOption): number => {
    switch (resolution) {
        case ResolutionOption.Landscape: return 16 / 9;
        case ResolutionOption.Portrait: return 9 / 16;
        case ResolutionOption.Square:
        default: return 1;
    }
}

const processImage = (file: File, targetResolution: ResolutionOption): Promise<ImageFile> => {
    return new Promise((resolve) => {
        const reader = new FileReader();
        reader.onload = (e) => {
            const img = new Image();
            img.onload = () => {
                const canvas = document.createElement('canvas');
                const ctx = canvas.getContext('2d');
                if (!ctx) return;

                const targetAspectRatio = getAspectRatio(targetResolution);
                const CANVAS_WIDTH = 1024; // Base width for consistency
                const CANVAS_HEIGHT = CANVAS_WIDTH / targetAspectRatio;

                canvas.width = CANVAS_WIDTH;
                canvas.height = CANVAS_HEIGHT;

                const imgAspectRatio = img.width / img.height;

                let drawWidth = canvas.width;
                let drawHeight = canvas.height;
                let x = 0;
                let y = 0;
                
                if (imgAspectRatio > targetAspectRatio) {
                    drawHeight = canvas.width / imgAspectRatio;
                    y = (canvas.height - drawHeight) / 2;
                } else { 
                    drawWidth = canvas.height * imgAspectRatio;
                    x = (canvas.width - drawWidth) / 2;
                }

                ctx.fillStyle = '#1e293b'; 
                ctx.fillRect(0, 0, canvas.width, canvas.height);
                ctx.drawImage(img, x, y, drawWidth, drawHeight);

                const dataUrl = canvas.toDataURL(file.type, 0.9);
                const base64String = dataUrl.split(',')[1];
                
                resolve({
                    preview: dataUrl,
                    base64: base64String,
                    mimeType: file.type,
                    originalFile: file,
                });
            };
            img.src = e.target?.result as string;
        };
        reader.readAsDataURL(file);
    });
}


interface AppProps {
  onNavigateHome: () => void;
  imageBatches: GeneratedImage[][];
  setImageBatches: React.Dispatch<React.SetStateAction<GeneratedImage[][]>>;
}

const App: React.FC<AppProps> = ({ onNavigateHome, imageBatches, setImageBatches }) => {
  const [imageFiles, setImageFiles] = useState<ImageFile[]>([]);
  const [resolution, setResolution] = useState<ResolutionOption>(ResolutionOption.Square);
  const [outputMode, setOutputMode] = useState<OutputMode>(OutputMode.Angles);
  const [isLoading, setIsLoading] = useState(false);
  const [selectedImage, setSelectedImage] = useState<GeneratedImage | null>(null);
  const [shotType, setShotType] = useState<ShotType>(ShotType.CloseUp);
  
  // Background Customization
  const [adapterBackgroundOption, setAdapterBackgroundOption] = useState<AdapterBackgroundOption>(AdapterBackgroundOption.StudioGray);
  const [customBackgroundPrompt, setCustomBackgroundPrompt] = useState('');
  const [backgroundFile, setBackgroundFile] = useState<ImageFile | null>(null);
  const [isBackgroundCustomizationEnabled, setIsBackgroundCustomizationEnabled] = useState(false);

  // Clothing Customization
  const [clothingOption, setClothingOption] = useState<ClothingOption>(ClothingOption.Classic);
  const [customClothingPrompt, setCustomClothingPrompt] = useState('');
  const [clothingFile, setClothingFile] = useState<ImageFile | null>(null);
  const [isClothingCustomizationEnabled, setIsClothingCustomizationEnabled] = useState(false);
  
  // Pose customization removed

  const [numberOfImages, setNumberOfImages] = useState(1);
  const isGenerationCancelled = useRef(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  const { removeFavorite, isFavorite } = useFavorites();
  const [error, setError] = useState('');
  const [imageToFavorite, setImageToFavorite] = useState<string | null>(null);

  // Favorites Picker State
  const [isPickerOpen, setIsPickerOpen] = useState(false);
  const [pickerTarget, setPickerTarget] = useState<'main' | 'clothing' | null>(null);

  useEffect(() => {
    // Reprocess images when resolution changes to update their aspect ratio
    const reprocessImages = async () => {
        if (imageFiles.length > 0) {
            const newImageFiles = await Promise.all(
                imageFiles.map(imageFile => {
                    // Only reprocess if the original file is available
                    if (imageFile.originalFile) {
                        return processImage(imageFile.originalFile, resolution);
                    }
                    // Fallback to the same file if original is missing
                    return Promise.resolve(imageFile);
                })
            );
            setImageFiles(newImageFiles);
        }
    };
    reprocessImages();
  }, [resolution]);
  
  const buildPrompt = useCallback((variationText: string) => {
    let backgroundPromptPart = '';
    if (isBackgroundCustomizationEnabled) {
      if (adapterBackgroundOption === AdapterBackgroundOption.Custom) {
          backgroundPromptPart = customBackgroundPrompt;
      } else {
          backgroundPromptPart = ADAPTER_BACKGROUND_PROMPT_MAP[adapterBackgroundOption] || '';
      }
    } else {
        backgroundPromptPart = ADAPTER_BACKGROUND_PROMPT_MAP[AdapterBackgroundOption.StudioGray] || '';
    }

    let clothingPromptPart = '';
    if (isClothingCustomizationEnabled) {
      if (clothingOption === ClothingOption.Custom) {
          clothingPromptPart = `The person is wearing: ${customClothingPrompt}.`;
      } else {
          clothingPromptPart = CLOTHING_PROMPT_MAP[clothingOption] || '';
      }
    } else {
        clothingPromptPart = CLOTHING_PROMPT_MAP[ClothingOption.Classic] || '';
    }

    const posePromptPart = "POSE: Create a natural, professional studio portrait pose.";

    return [
      BASE_PROMPT,
      SHOT_TYPE_PROMPT_MAP[shotType],
      clothingPromptPart,
      backgroundPromptPart,
      posePromptPart,
      RESOLUTION_PROMPT_MAP[resolution],
      `Specific Variation: "${variationText}"`,
    ].filter(Boolean).join(' ');
  }, [shotType, resolution, adapterBackgroundOption, customBackgroundPrompt, clothingOption, customClothingPrompt, isBackgroundCustomizationEnabled, isClothingCustomizationEnabled]);

  const updateImageInBatch = (id: string, updates: Partial<GeneratedImage>) => {
    setImageBatches(prevBatches => {
        return prevBatches.map(batch =>
            batch.map(img => (img.id === id ? { ...img, ...updates } : img))
        );
    });
  };

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (files) {
        for (const file of Array.from(files) as File[]) {
            if (imageFiles.length < 10) {
                const processedFile = await processImage(file, resolution);
                setImageFiles(prev => [...prev, processedFile]);
            }
        }
    }
    if(event.target) event.target.value = ''; // Reset input
  };

  const handleFavoriteSelect = (image: GeneratedImage) => {
      if (!image.src) return;
      
      const base64String = image.src.split(',')[1];
      const mimeType = image.src.match(/data:(.*);/)?.[1] || 'image/png';
      
      const imageFile: ImageFile = {
          preview: image.src,
          base64: base64String,
          mimeType: mimeType
      };

      if (pickerTarget === 'main') {
          if (imageFiles.length < 10) {
              setImageFiles(prev => [...prev, imageFile]);
          } else {
              alert("Maximum of 10 images allowed.");
          }
      } else if (pickerTarget === 'clothing') {
          setClothingFile(imageFile);
      }
      
      setIsPickerOpen(false);
  };
  
  const handleDeleteImage = (index: number) => {
    setImageFiles(prev => prev.filter((_, i) => i !== index));
  };


  const handleSubmit = useCallback(async () => {
    if (imageFiles.length === 0) return;
   
    setError('');
    isGenerationCancelled.current = false;
    setIsLoading(true);

    const generationId = Date.now();
    const variations = VARIATION_PROMPTS[outputMode].slice(0, numberOfImages);
    const newImages: GeneratedImage[] = variations.map(v => ({
      id: `${v.id}_${generationId}`,
      src: null,
      prompt: buildPrompt(v.text),
      status: 'pending',
      resolution: resolution,
      backgroundPrompt: ''
    }));
    setImageBatches(prev => [newImages, ...prev]);
    
    const modelId = 'gemini-2.5-flash-image';

    for (const variation of variations) {
      if (isGenerationCancelled.current) break;
      const uniqueId = `${variation.id}_${generationId}`;
      try {
        const fullPrompt = buildPrompt(variation.text);
        // Pass null for poseFile as it was removed
        const resultSrc = await generatePortrait(imageFiles, fullPrompt, backgroundFile, clothingFile, null, modelId);
        if (isGenerationCancelled.current) break;
        updateImageInBatch(uniqueId, { src: resultSrc, status: 'success' });
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : String(error);
        console.error(`Failed to generate variation ${variation.id}:`, error);
        updateImageInBatch(uniqueId, { status: 'error', error: errorMessage });
      }
       if (variations.length > 1) await sleep(2500);
    }
    
    setIsLoading(false);
  }, [imageFiles, resolution, outputMode, buildPrompt, backgroundFile, clothingFile, numberOfImages, setImageBatches]);

  const handleStopGeneration = () => {
    isGenerationCancelled.current = true;
    setIsLoading(false);
    setImageBatches(prevBatches => {
      if (prevBatches.length === 0) return [];
      const newBatches = [...prevBatches];
      newBatches[0] = newBatches[0].map(img => img.status === 'pending' ? { ...img, status: 'error', error: "Cancelled by user" } : img);
      return newBatches;
    });
  };
  
  const handleRegenerate = useCallback(async (imageId: string) => {
    const imageToRegen = imageBatches.flat().find(img => img.id === imageId);
    if (!imageToRegen || imageFiles.length === 0) return;

    updateImageInBatch(imageId, { status: 'pending', error: undefined });
    const modelId = 'gemini-2.5-flash-image';

    try {
        // Pass null for poseFile
        const resultSrc = await generatePortrait(imageFiles, imageToRegen.prompt, backgroundFile, clothingFile, null, modelId);
        updateImageInBatch(imageId, { src: resultSrc, status: 'success' });
    } catch (error) {
        const errorMessage = error instanceof Error ? error.message : String(error);
        console.error(`Failed to regenerate image ${imageId}:`, error);
        updateImageInBatch(imageId, { status: 'error', error: errorMessage });
    }
  }, [imageBatches, imageFiles, backgroundFile, clothingFile, setImageBatches]);

  const handleDelete = (imageId: string) => {
    const imageToDelete = imageBatches.flat().find(img => img.id === imageId);
    if (imageToDelete?.src && isFavorite(imageToDelete.src)) {
      removeFavorite(imageToDelete.src);
    }
    setImageBatches(prev => prev.map(batch => batch.filter(img => img.id !== imageId)).filter(batch => batch.length > 0));
    if (selectedImage?.id === imageId) {
      setSelectedImage(null);
    }
  };
  
  const handleDownload = (src: string) => {
    const link = document.createElement('a');
    link.href = src;
    link.download = `portrait_${Date.now()}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };
  
  const handleDownloadAll = () => {
    imageBatches.flat().forEach((image, index) => {
      if (image.src && image.status === 'success') {
        setTimeout(() => handleDownload(image.src!), index * 300);
      }
    });
  };

  const isSubmitDisabled = imageFiles.length === 0 || isLoading;

  return (
    <div className="min-h-screen bg-brand-primary flex flex-col md:flex-row">
      <header className="md:hidden p-4 bg-brand-secondary/50 backdrop-blur-sm border-b border-brand-secondary flex items-center gap-4">
          <button onClick={onNavigateHome} title="Вернуться в меню" className="text-brand-text-secondary hover:text-brand-accent transition-colors">
            <HomeIcon />
          </button>
          <h1 className="text-xl font-bold text-brand-text-primary">Портретный адаптер</h1>
      </header>

      <aside className="w-full md:w-96 bg-brand-secondary/30 p-4 md:p-6 flex-shrink-0 space-y-6 md:h-screen md:overflow-y-auto">
        <div className="hidden md:flex items-center gap-4">
          <button onClick={onNavigateHome} title="Вернуться в меню" className="text-brand-text-secondary hover:text-brand-accent transition-colors">
            <HomeIcon />
          </button>
          <div>
            <h1 className="text-2xl font-bold text-brand-text-primary">Портретный адаптер</h1>
            <p className="text-sm text-brand-text-secondary">Создайте 3D-адаптацию лица</p>
          </div>
        </div>

        <div>
            <label className="block text-sm font-medium text-brand-text-secondary mb-1">1. Загрузите фото лица (3-5 шт.)</label>
            <div className="grid grid-cols-3 gap-2">
                {imageFiles.map((file, index) => (
                    <div key={index} className="relative group aspect-square">
                        <img src={file.preview} alt={`preview ${index}`} className="w-full h-full object-cover rounded-md"/>
                        <button 
                            onClick={() => handleDeleteImage(index)}
                            className="absolute top-1 right-1 bg-black/60 text-white rounded-full p-1 hover:bg-black/80 transition-opacity opacity-0 group-hover:opacity-100"
                            aria-label="Удалить"
                            title="Удалить"
                        >
                            <CloseIcon />
                        </button>
                    </div>
                ))}
                {imageFiles.length < 10 && (
                    <>
                        <button 
                            onClick={() => fileInputRef.current?.click()}
                            className="flex flex-col items-center justify-center aspect-square border-2 border-dashed border-brand-secondary rounded-md text-brand-text-secondary hover:border-brand-accent hover:text-brand-accent transition-colors"
                        >
                            <UploadIcon />
                            <span className="text-xs mt-1">Загрузить</span>
                        </button>
                        <button 
                            onClick={() => { setPickerTarget('main'); setIsPickerOpen(true); }}
                            className="flex flex-col items-center justify-center aspect-square border-2 border-dashed border-brand-secondary rounded-md text-brand-text-secondary hover:border-brand-accent hover:text-brand-accent transition-colors"
                            title="Выбрать из избранного"
                        >
                            <StarIcon />
                            <span className="text-xs mt-1 text-center px-1">Избранное</span>
                        </button>
                    </>
                )}
            </div>
            <input 
                ref={fileInputRef}
                id="multi-photo-upload"
                name="multi-photo-upload"
                type="file"
                multiple
                className="sr-only"
                onChange={handleFileChange}
                accept="image/png, image/jpeg"
            />
            <p className="mt-2 text-xs text-brand-text-secondary">Для лучшего результата загрузите 3-5 фото с разных ракурсов, с нейтральным выражением лица, без очков.</p>
        </div>


        <div className="space-y-4 pt-4 border-t border-brand-secondary">
          <h2 className="text-lg font-semibold text-brand-text-primary">2. Настройки генерации</h2>
          <ToggleSwitch
            label="Режим вывода"
            enabled={outputMode === OutputMode.Angles}
            onChange={(enabled) => setOutputMode(enabled ? OutputMode.Angles : OutputMode.Expressions)}
            description={outputMode}
          />
          <SelectInput
            label="План"
            options={SHOT_TYPE_OPTIONS}
            value={shotType}
            onChange={(v) => setShotType(v as ShotType)}
          />
          <SelectInput
            label="Формат"
            options={RESOLUTION_OPTIONS}
            value={resolution}
            onChange={(v) => setResolution(v as ResolutionOption)}
          />
           <div>
              <label htmlFor="image-count" className="block text-sm font-medium text-brand-text-secondary mb-1">
                  Количество изображений: <span className="font-bold text-brand-accent">{numberOfImages}</span>
              </label>
              <input
                  id="image-count"
                  type="range"
                  min="1"
                  max="10"
                  value={numberOfImages}
                  onChange={(e) => setNumberOfImages(Number(e.target.value))}
                  className="w-full h-2 bg-brand-secondary rounded-lg appearance-none cursor-pointer accent-brand-accent"
              />
          </div>
        </div>
        
        <div className="space-y-4 pt-4 border-t border-brand-secondary">
            <h2 className="text-lg font-semibold text-brand-text-primary">3. Кастомизация (Опционально)</h2>
            
            {/* Background Customization */}
            <ToggleSwitch
                label="Настроить фон"
                enabled={isBackgroundCustomizationEnabled}
                onChange={(enabled) => {
                    setIsBackgroundCustomizationEnabled(enabled);
                    if (!enabled) {
                        setAdapterBackgroundOption(AdapterBackgroundOption.StudioGray);
                        setCustomBackgroundPrompt('');
                        setBackgroundFile(null);
                    }
                }}
            />
            {isBackgroundCustomizationEnabled && (
                <div className="space-y-4 pl-4 border-l-2 border-brand-secondary/50">
                    <SelectInput
                        label="Фон"
                        options={ADAPTER_BACKGROUND_OPTIONS}
                        value={adapterBackgroundOption}
                        onChange={(val) => {
                            setAdapterBackgroundOption(val as AdapterBackgroundOption);
                            if (val !== AdapterBackgroundOption.Custom) setCustomBackgroundPrompt('');
                        }}
                    />
                     {adapterBackgroundOption === AdapterBackgroundOption.Custom && (
                        <textarea value={customBackgroundPrompt} onChange={e => setCustomBackgroundPrompt(e.target.value)} placeholder="Опишите фон, например: 'на пляже во время заката'" rows={2} className="block w-full text-sm bg-brand-secondary border-gray-600 rounded-md text-brand-text-primary p-2"/>
                    )}
                </div>
            )}
            
            {/* Clothing Customization */}
            <ToggleSwitch
                label="Настроить одежду"
                enabled={isClothingCustomizationEnabled}
                onChange={(enabled) => {
                    setIsClothingCustomizationEnabled(enabled);
                    if (!enabled) {
                        setClothingOption(ClothingOption.Classic);
                        setCustomClothingPrompt('');
                        setClothingFile(null);
                    }
                }}
            />
            {isClothingCustomizationEnabled && (
                <div className="space-y-4 pl-4 border-l-2 border-brand-secondary/50">
                    <SelectInput
                        label="Одежда"
                        options={CLOTHING_OPTIONS}
                        value={clothingOption}
                        onChange={(val) => {
                            setClothingOption(val as ClothingOption);
                            if (val !== ClothingOption.Custom) {
                                setClothingFile(null);
                                setCustomClothingPrompt('');
                            }
                        }}
                    />
                    {clothingOption === ClothingOption.Custom && (
                        <textarea value={customClothingPrompt} onChange={e => setCustomClothingPrompt(e.target.value)} placeholder="Например: 'красная рубашка в клетку'" rows={2} className="block w-full text-sm bg-brand-secondary border-gray-600 rounded-md text-brand-text-primary p-2"/>
                    )}
                </div>
            )}
        </div>

        <div className="pt-4 sticky bottom-0 bg-brand-secondary/30 md:bg-transparent pb-4 md:pb-0">
          {isLoading ? (
             <button onClick={handleStopGeneration} className="w-full bg-red-600 text-white font-bold py-3 px-4 rounded-md hover:bg-red-500 transition-colors flex items-center justify-center">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-2" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M5 5a1 1 0 00-1 1v8a1 1 0 001 1h8a1 1 0 001-1V6a1 1 0 00-1-1H5z" clipRule="evenodd" /></svg>
                Стоп
            </button>
          ) : (
            <button onClick={handleSubmit} disabled={isSubmitDisabled} className="w-full bg-brand-accent text-brand-primary font-bold py-3 px-4 rounded-md hover:bg-amber-400 transition-colors disabled:bg-gray-500 disabled:cursor-not-allowed">
              Сгенерировать
            </button>
          )}
          {error && <p className="text-sm text-center text-red-500 mt-2">{error}</p>}
        </div>
      </aside>

      <main className="flex-1 bg-brand-primary">
        <ImageGallery 
          title={outputMode}
          imageBatches={imageBatches}
          onDownload={handleDownload}
          onRegenerate={handleRegenerate}
          onDelete={handleDelete}
          onDownloadAll={handleDownloadAll}
          onImageClick={setSelectedImage}
          isFavorite={isFavorite}
          onAddToFavorites={(src) => setImageToFavorite(src)}
          onRemoveFromFavorites={removeFavorite}
        />
      </main>

      {selectedImage && (
        <ImageModal
          image={selectedImage}
          onClose={() => setSelectedImage(null)}
          onDownload={handleDownload}
          onRegenerate={handleRegenerate}
          onDelete={handleDelete}
          isFavorite={selectedImage.src ? isFavorite(selectedImage.src) : false}
          onAddToFavorites={(src) => setImageToFavorite(src)}
          onRemoveFromFavorites={removeFavorite}
        />
      )}
      {imageToFavorite && <AddToFavoritesModal imageSrc={imageToFavorite} onClose={() => setImageToFavorite(null)} />}
      {isPickerOpen && <FavoritesPickerModal onClose={() => setIsPickerOpen(false)} onImageSelect={handleFavoriteSelect} />}
    </div>
  );
};

export default App;
