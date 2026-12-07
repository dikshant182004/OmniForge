import { LocaleCode } from '../types/omniforge';

export interface LocaleStrings {
  brandTagline: string;
  heroTitle: string;
  heroSubtitle: string;
  localFirstBadge: string;
  processingOnDevice: string;
  dropAnything: string;
  dropSubtitle: string;
  openFile: string;
  searchPlaceholder: string;
  home: string;
  workflows: string;
  aiCopilot: string;
  p2pShare: string;
  favorites: string;
  recentFiles: string;
  compareGuides: string;
  privacyCenter: string;
  statistics: string;
  changelog: string;
  settings: string;
  studiosHeading: string;
  curatedMostUsed: string;
  quickActions: string;
  pinnedFavorites: string;
  zeroUploads: string;
  noAccount: string;
  worksOffline: string;
  noWatermarks: string;
  sendToTool: string;
  pushToWorkflow: string;
  downloadResult: string;
  eraseAllData: string;
}

export const LOCALE_LABELS: Record<LocaleCode, string> = {
  en: 'English',
  es: 'Español',
  fr: 'Français',
  de: 'Deutsch',
  ja: '日本語',
  hi: 'हिन्दी',
};

export const I18N: Record<LocaleCode, LocaleStrings> = {
  en: {
    brandTagline: 'Local-First Browser Mega Toolbox',
    heroTitle: 'Every file, media, data & PDF studio — running purely in your browser.',
    heroSubtitle:
      '700+ local-first tools across 13 creative and engineering studios. Works offline after first visit, powered by on-device AI, with zero uploads.',
    localFirstBadge: 'Nothing leaves your device',
    processingOnDevice: 'Processing on this device',
    dropAnything: 'Drop any file here — we will route it automatically',
    dropSubtitle: 'PDF, PNG/JPG/WebP/SVG, MP4/WebM, MP3/WAV, CSV/JSON/YAML, ZIP, Markdown, or encrypted .enc',
    openFile: 'Open File',
    searchPlaceholder: 'Search 700+ tools, docs, recent files, or ask a goal (⌘K)…',
    home: 'Dashboard',
    workflows: 'Workflow Engine',
    aiCopilot: 'AI Copilot',
    p2pShare: 'P2P Share',
    favorites: 'Favorites',
    recentFiles: 'Recent Files',
    compareGuides: 'Compare & Guides',
    privacyCenter: 'Privacy Center',
    statistics: 'Platform Stats',
    changelog: 'Changelog',
    settings: 'Settings',
    studiosHeading: '13 Mega-Studios',
    curatedMostUsed: 'Curated Most Used',
    quickActions: 'Quick Launch Workbenches',
    pinnedFavorites: 'Pinned Favorites',
    zeroUploads: '0 server uploads',
    noAccount: 'No account required',
    worksOffline: 'Works offline (PWA)',
    noWatermarks: 'No watermarks or limits',
    sendToTool: 'Send to…',
    pushToWorkflow: 'Push to Workflow',
    downloadResult: 'Download',
    eraseAllData: 'Erase all local data',
  },
  es: {
    brandTagline: 'Caja de herramientas local en tu navegador',
    heroTitle: 'Cada estudio de archivos, medios, datos y PDF — ejecutándose en tu navegador.',
    heroSubtitle:
      'Más de 700 herramientas locales en 13 estudios. Funciona sin conexión tras la primera visita, con IA en el dispositivo y cero subidas.',
    localFirstBadge: 'Nada sale de tu dispositivo',
    processingOnDevice: 'Procesando en este dispositivo',
    dropAnything: 'Suelta cualquier archivo aquí — lo detectaremos al instante',
    dropSubtitle: 'PDF, PNG/JPG/WebP/SVG, MP4/WebM, MP3/WAV, CSV/JSON/YAML, ZIP o Markdown',
    openFile: 'Abrir archivo',
    searchPlaceholder: 'Buscar 700+ herramientas, archivos recientes o describir una meta (⌘K)…',
    home: 'Panel',
    workflows: 'Flujos de trabajo',
    aiCopilot: 'Copiloto IA',
    p2pShare: 'Compartir P2P',
    favorites: 'Favoritos',
    recentFiles: 'Archivos recientes',
    compareGuides: 'Guías y comparativas',
    privacyCenter: 'Centro de privacidad',
    statistics: 'Estadísticas',
    changelog: 'Historial',
    settings: 'Ajustes',
    studiosHeading: '13 Mega-Estudios',
    curatedMostUsed: 'Más utilizados',
    quickActions: 'Mesas de trabajo rápidas',
    pinnedFavorites: 'Favoritos fijados',
    zeroUploads: '0 subidas al servidor',
    noAccount: 'Sin registro',
    worksOffline: 'Funciona sin conexión',
    noWatermarks: 'Sin marcas de agua',
    sendToTool: 'Enviar a…',
    pushToWorkflow: 'Enviar al flujo',
    downloadResult: 'Descargar',
    eraseAllData: 'Borrar datos locales',
  },
  fr: {
    brandTagline: 'Boîte à outils locale dans votre navigateur',
    heroTitle: 'Chaque studio fichiers, médias, données et PDF — directement dans votre navigateur.',
    heroSubtitle:
      'Plus de 700 outils locaux répartis dans 13 studios. Fonctionne hors ligne après la première visite, avec IA locale et zéro envoi.',
    localFirstBadge: 'Rien ne quitte votre appareil',
    processingOnDevice: 'Traitement sur cet appareil',
    dropAnything: 'Déposez n’importe quel fichier — routage automatique',
    dropSubtitle: 'PDF, PNG/JPG/WebP/SVG, MP4/WebM, MP3/WAV, CSV/JSON/YAML, ZIP ou Markdown',
    openFile: 'Ouvrir un fichier',
    searchPlaceholder: 'Rechercher parmi 700+ outils, fichiers récents ou objectif (⌘K)…',
    home: 'Tableau de bord',
    workflows: 'Moteur de flux',
    aiCopilot: 'Copilote IA',
    p2pShare: 'Partage P2P',
    favorites: 'Favoris',
    recentFiles: 'Fichiers récents',
    compareGuides: 'Guides & comparatifs',
    privacyCenter: 'Confidentialité',
    statistics: 'Statistiques',
    changelog: 'Nouveautés',
    settings: 'Paramètres',
    studiosHeading: '13 Méga-Studios',
    curatedMostUsed: 'Les plus utilisés',
    quickActions: 'Ateliers rapides',
    pinnedFavorites: 'Favoris épinglés',
    zeroUploads: '0 envoi serveur',
    noAccount: 'Sans compte',
    worksOffline: 'Mode hors ligne',
    noWatermarks: 'Sans filigrane',
    sendToTool: 'Envoyer vers…',
    pushToWorkflow: 'Ajouter au flux',
    downloadResult: 'Télécharger',
    eraseAllData: 'Effacer les données locales',
  },
  de: {
    brandTagline: 'Lokale Browser-Toolbox ohne Uploads',
    heroTitle: 'Jedes Datei-, Medien-, Daten- & PDF-Studio — direkt in Ihrem Browser.',
    heroSubtitle:
      'Über 700 lokale Werkzeuge in 13 Studios. Nach dem ersten Besuch offline nutzbar, mit lokaler KI und null Uploads.',
    localFirstBadge: 'Nichts verlässt Ihr Gerät',
    processingOnDevice: 'Verarbeitung auf diesem Gerät',
    dropAnything: 'Beliebige Datei hier ablegen — automatische Erkennung',
    dropSubtitle: 'PDF, PNG/JPG/WebP/SVG, MP4/WebM, MP3/WAV, CSV/JSON/YAML, ZIP oder Markdown',
    openFile: 'Datei öffnen',
    searchPlaceholder: '700+ Tools, letzte Dateien oder Ziel suchen (⌘K)…',
    home: 'Übersicht',
    workflows: 'Workflow-Engine',
    aiCopilot: 'KI-Copilot',
    p2pShare: 'P2P-Teilen',
    favorites: 'Favoriten',
    recentFiles: 'Letzte Dateien',
    compareGuides: 'Vergleiche & Guides',
    privacyCenter: 'Datenschutz',
    statistics: 'Statistiken',
    changelog: 'Änderungsprotokoll',
    settings: 'Einstellungen',
    studiosHeading: '13 Mega-Studios',
    curatedMostUsed: 'Häufig genutzt',
    quickActions: 'Schnellstart-Studios',
    pinnedFavorites: 'Angeheftete Favoriten',
    zeroUploads: '0 Server-Uploads',
    noAccount: 'Kein Konto nötig',
    worksOffline: 'Offline-fähig (PWA)',
    noWatermarks: 'Keine Wasserzeichen',
    sendToTool: 'Senden an…',
    pushToWorkflow: 'In Workflow übernehmen',
    downloadResult: 'Herunterladen',
    eraseAllData: 'Alle lokalen Daten löschen',
  },
  ja: {
    brandTagline: '完全ローカル実行ブラウザ統合スタジオ',
    heroTitle: 'あらゆるファイル・メディア・データ・PDF作業を、ブラウザ内だけで完結。',
    heroSubtitle:
      '13スタジオ・700以上のツールを完全クライアントサイドで実行。初回読み込み後はオフライン対応、端末内AI搭載、アップロードゼロ。',
    localFirstBadge: 'データは端末の外へ送信されません',
    processingOnDevice: 'この端末でローカル処理中',
    dropAnything: 'ファイルをドロップ — 種類を自動判定して最適なツールへ案内',
    dropSubtitle: 'PDF, PNG/JPG/WebP/SVG, MP4/WebM, MP3/WAV, CSV/JSON/YAML, ZIP, Markdown 対応',
    openFile: 'ファイルを開く',
    searchPlaceholder: '700以上のツール、履歴、またはやりたいことを入力 (⌘K)…',
    home: 'ダッシュボード',
    workflows: 'ワークフロー',
    aiCopilot: 'AI コパイロット',
    p2pShare: 'P2P 共有',
    favorites: 'お気に入り',
    recentFiles: '最近のファイル',
    compareGuides: '比較・ガイド',
    privacyCenter: 'プライバシー',
    statistics: '統計情報',
    changelog: '更新履歴',
    settings: '設定',
    studiosHeading: '13 メガスタジオ',
    curatedMostUsed: 'よく使われるツール',
    quickActions: '主力ワークベンチ',
    pinnedFavorites: 'お気に入り一覧',
    zeroUploads: 'サーバー送信ゼロ',
    noAccount: '登録不要',
    worksOffline: 'オフライン対応',
    noWatermarks: '透かし・回数制限なし',
    sendToTool: '別ツールへ送る…',
    pushToWorkflow: 'ワークフローへ追加',
    downloadResult: '保存',
    eraseAllData: 'ローカルデータを消去',
  },
  hi: {
    brandTagline: 'ब्राउज़र में चलने वाला लोकल-फर्स्ट मेगा टूलबॉक्स',
    heroTitle: 'फ़ाइल, मीडिया, डेटा और PDF का हर स्टूडियो — सीधे आपके ब्राउज़र में।',
    heroSubtitle:
      '13 स्टूडियो में 700+ लोकल-फर्स्ट टूल। पहली विज़िट के बाद ऑफ़लाइन काम करता है, ऑन-डिवाइस AI के साथ और ज़ीरो अपलोड।',
    localFirstBadge: 'आपका डेटा डिवाइस से बाहर नहीं जाता',
    processingOnDevice: 'इसी डिवाइस पर प्रोसेस हो रहा है',
    dropAnything: 'कोई भी फ़ाइल यहाँ छोड़ें — हम अपने आप सही टूल खोलेंगे',
    dropSubtitle: 'PDF, PNG/JPG/WebP/SVG, MP4/WebM, MP3/WAV, CSV/JSON/YAML, ZIP या Markdown',
    openFile: 'फ़ाइल खोलें',
    searchPlaceholder: '700+ टूल, हाल की फ़ाइलें खोजें या अपना लक्ष्य लिखें (⌘K)…',
    home: 'डैशबोर्ड',
    workflows: 'वर्कफ़्लो इंजन',
    aiCopilot: 'AI कोपायलट',
    p2pShare: 'P2P शेयर',
    favorites: 'पसंदीदा',
    recentFiles: 'हाल की फ़ाइलें',
    compareGuides: 'तुलना और गाइड',
    privacyCenter: 'प्राइवेसी सेंटर',
    statistics: 'आँकड़े',
    changelog: 'बदलाव लॉग',
    settings: 'सेटिंग्स',
    studiosHeading: '13 मेगा-स्टूडियो',
    curatedMostUsed: 'सबसे लोकप्रिय',
    quickActions: 'प्रमुख वर्कबेंच',
    pinnedFavorites: 'पिन किए गए टूल',
    zeroUploads: '0 सर्वर अपलोड',
    noAccount: 'अकाउंट की ज़रूरत नहीं',
    worksOffline: 'ऑफ़लाइन काम करता है',
    noWatermarks: 'कोई वॉटरमार्क नहीं',
    sendToTool: 'अगले टूल में भेजें…',
    pushToWorkflow: 'वर्कफ़्लो में जोड़ें',
    downloadResult: 'डाउनलोड करें',
    eraseAllData: 'सभी लोकल डेटा मिटाएँ',
  },
};
