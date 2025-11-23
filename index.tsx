
import React, { useState } from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { HomePage } from './components/HomePage';
import { PhotoGenerationPage } from './components/PhotoGenerationPage';
import { FaceSelectionPage } from './components/FaceSelectionPage';
import { EditingPage } from './components/EditingPage';
import { FavoritesProvider } from './contexts/AuthContext';
import { CreditsDisplay } from './components/CreditsDisplay';
import { FavoritesPage } from './components/FavoritesPage';
import { VoiceoverPage } from './components/VoiceoverPage';
import { GeneratedImage } from './types';

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error("Could not find root element to mount to");
}

const AppContainer: React.FC = () => {
    const [page, setPage] = useState('menu');
    const [previousPage, setPreviousPage] = useState('menu'); // For back navigation
    
    // State for generated images, lifted up to preserve state across views
    const [adapterImageBatches, setAdapterImageBatches] = useState<GeneratedImage[][]>([]);
    const [generationImageBatches, setGenerationImageBatches] = useState<GeneratedImage[][]>([]);
    const [faceImage, setFaceImage] = useState<GeneratedImage | null>(null);
    const [faceVariations, setFaceVariations] = useState<GeneratedImage[]>([]);
    const [faceEmotionCache, setFaceEmotionCache] = useState<Record<string, GeneratedImage>>({});
    const [editingImages, setEditingImages] = useState<GeneratedImage[]>([]);

    const navigateTo = (targetPage: string) => setPage(targetPage);
    
    const navigateToMenu = () => setPage('menu');
    const navigateToAdapter = () => navigateTo('adapter');
    const navigateToGeneration = () => navigateTo('generation');
    const navigateToFaceSelection = () => navigateTo('faceSelection');
    const navigateToFavorites = () => {
        setPreviousPage(page);
        navigateTo('favorites');
    };
    const navigateToEditing = () => navigateTo('editing');
    const navigateToVoiceover = () => navigateTo('voiceover');
    
    const navigateBack = () => setPage(previousPage);

    let currentPage;
    switch (page) {
        case 'menu':
            currentPage = <HomePage 
                onNavigateToAdapter={navigateToAdapter} 
                onNavigateToGeneration={navigateToGeneration} 
                onNavigateToFaceSelection={navigateToFaceSelection} 
                onNavigateToEditing={navigateToEditing} 
                onNavigateToVoiceover={navigateToVoiceover}
            />;
            break;
        case 'adapter':
            currentPage = <App onNavigateHome={navigateToMenu} imageBatches={adapterImageBatches} setImageBatches={setAdapterImageBatches} />;
            break;
        case 'generation':
            currentPage = <PhotoGenerationPage onNavigateBack={navigateToMenu} imageBatches={generationImageBatches} setImageBatches={setGenerationImageBatches} />;
            break;
        case 'faceSelection':
            currentPage = <FaceSelectionPage 
                onNavigateBack={navigateToMenu}
                generatedImageObject={faceImage}
                setGeneratedImageObject={setFaceImage}
                variations={faceVariations}
                setVariations={setFaceVariations}
                emotionCache={faceEmotionCache}
                setEmotionCache={setFaceEmotionCache}
            />;
            break;
        case 'editing':
            currentPage = <EditingPage onNavigateBack={navigateToMenu} images={editingImages} setImages={setEditingImages} />;
            break;
        case 'favorites':
            currentPage = <FavoritesPage onNavigateBack={navigateBack} />;
            break;
        case 'voiceover':
            currentPage = <VoiceoverPage onNavigateBack={navigateToMenu} />;
            break;
        default:
            currentPage = <HomePage 
                onNavigateToAdapter={navigateToAdapter} 
                onNavigateToGeneration={navigateToGeneration} 
                onNavigateToFaceSelection={navigateToFaceSelection} 
                onNavigateToEditing={navigateToEditing}
                onNavigateToVoiceover={navigateToVoiceover}
            />;
    }

    return (
        <>
            <CreditsDisplay onFavoritesClick={navigateToFavorites} onHomeClick={navigateToMenu} />
            {currentPage}
        </>
    );
};


const root = ReactDOM.createRoot(rootElement);
root.render(
  <React.StrictMode>
    <FavoritesProvider>
        <AppContainer />
    </FavoritesProvider>
  </React.StrictMode>
);
