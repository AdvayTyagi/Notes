// Note Colors
const noteColors = [
    { name: 'default', value: 'var(--primary)' },
    { name: 'emerald', value: '#10b981' },
    { name: 'rose', value: '#f43f5e' },
    { name: 'amber', value: '#f59e0b' },
    { name: 'cyan', value: '#06b6d4' },
    { name: 'violet', value: '#8b5cf6' }
];

// App State
let notes = JSON.parse(localStorage.getItem('lumina_notes')) || [];
let currentFilter = 'all';
let searchQuery = '';
let isDarkTheme = localStorage.getItem('theme') === 'dark';
let editingNoteId = null;
let selectedColor = noteColors[0].value;

// DOM Elements
const notesGrid = document.getElementById('notesGrid');
const addNoteBtn = document.getElementById('addNoteBtn');
const noteModal = document.getElementById('noteModal');
const closeModalBtn = document.getElementById('closeModalBtn');
const saveNoteBtn = document.getElementById('saveNoteBtn');
const deleteNoteBtn = document.getElementById('deleteNoteBtn');
const noteTitleInput = document.getElementById('noteTitle');
const noteContentInput = document.getElementById('noteContent');
const favoriteToggleBtn = document.getElementById('favoriteToggleBtn');
const searchInput = document.getElementById('searchInput');
const themeToggle = document.getElementById('themeToggle');
const navItems = document.querySelectorAll('.nav-item');
const emptyState = document.getElementById('emptyState');
const pageTitle = document.getElementById('pageTitle');
const noteCount = document.getElementById('noteCount');
const colorPicker = document.getElementById('colorPicker');
const storageUsed = document.getElementById('storageUsed');
const storageProgress = document.getElementById('storageProgress');
const toastContainer = document.getElementById('toastContainer');

// Initialize App
function init() {
    // Theme setup
    if (isDarkTheme) document.body.setAttribute('data-theme', 'dark');
    updateThemeIcon();

    // Setup color picker
    renderColorPicker();

    // Render initial notes
    renderNotes();
    updateStorageInfo();

    // Event Listeners
    setupEventListeners();
}

// Event Listeners Setup
function setupEventListeners() {
    // Modal
    addNoteBtn.addEventListener('click', () => openModal());
    closeModalBtn.addEventListener('click', closeModal);
    noteModal.addEventListener('click', (e) => {
        if (e.target === noteModal) closeModal();
    });

    // Note actions
    saveNoteBtn.addEventListener('click', saveNote);
    deleteNoteBtn.addEventListener('click', deleteNote);
    favoriteToggleBtn.addEventListener('click', toggleModalFavorite);

    // Search and Filter
    searchInput.addEventListener('input', (e) => {
        searchQuery = e.target.value.toLowerCase();
        renderNotes();
    });

    navItems.forEach(item => {
        item.addEventListener('click', (e) => {
            e.preventDefault();
            navItems.forEach(nav => nav.classList.remove('active'));
            item.classList.add('active');
            
            currentFilter = item.getAttribute('data-filter');
            
            // Update Title
            if (currentFilter === 'all') pageTitle.textContent = 'All Notes';
            if (currentFilter === 'favorites') pageTitle.textContent = 'Favorites';
            if (currentFilter === 'recent') pageTitle.textContent = 'Recent Notes';
            
            renderNotes();
        });
    });

    // Theme toggle
    themeToggle.addEventListener('click', toggleTheme);

    // Keyboard shortcuts
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && noteModal.classList.contains('active')) {
            closeModal();
        }
        // Ctrl/Cmd + Enter to save
        if ((e.ctrlKey || e.metaKey) && e.key === 'Enter' && noteModal.classList.contains('active')) {
            saveNote();
        }
    });
}

// Render Color Picker
function renderColorPicker() {
    colorPicker.innerHTML = noteColors.map((color, index) => `
        <div class="color-option ${index === 0 ? 'selected' : ''}" 
             style="background-color: ${color.value === 'var(--primary)' ? 'hsl(250, 85%, 60%)' : color.value}"
             data-color="${color.value}">
        </div>
    `).join('');

    const colorOptions = document.querySelectorAll('.color-option');
    colorOptions.forEach(option => {
        option.addEventListener('click', () => {
            colorOptions.forEach(opt => opt.classList.remove('selected'));
            option.classList.add('selected');
            selectedColor = option.getAttribute('data-color');
            
            // Adjust modal header indicator color if we want strictly
            document.querySelector('.modal-header').style.borderBottomColor = 
                selectedColor === 'var(--primary)' ? 'var(--border)' : selectedColor;
        });
    });
}

// Select specific color in picker
function selectPickerColor(colorValue) {
    const options = document.querySelectorAll('.color-option');
    options.forEach(opt => opt.classList.remove('selected'));
    
    selectedColor = colorValue || noteColors[0].value;
    
    const targetOption = Array.from(options).find(opt => opt.getAttribute('data-color') === selectedColor);
    if (targetOption) targetOption.classList.add('selected');
}

// Theme Management
function toggleTheme() {
    isDarkTheme = !isDarkTheme;
    if (isDarkTheme) {
        document.body.setAttribute('data-theme', 'dark');
        localStorage.setItem('theme', 'dark');
    } else {
        document.body.removeAttribute('data-theme');
        localStorage.setItem('theme', 'light');
    }
    updateThemeIcon();
}

function updateThemeIcon() {
    themeToggle.innerHTML = isDarkTheme 
        ? '<i class="fa-solid fa-sun"></i>' 
        : '<i class="fa-solid fa-moon"></i>';
}

// Core Logic: Rendering
function renderNotes() {
    let filteredNotes = notes.filter(note => {
        // Search
        const matchesSearch = note.title.toLowerCase().includes(searchQuery) || 
                              note.content.toLowerCase().includes(searchQuery);
        if (!matchesSearch) return false;

        // Filters
        if (currentFilter === 'favorites') return note.isFavorite;
        return true;
    });

    // Sorting
    if (currentFilter === 'recent') {
        filteredNotes.sort((a, b) => b.updatedAt - a.updatedAt);
    } else {
        // Default sort by create date
        filteredNotes.sort((a, b) => b.createdAt - a.createdAt);
    }

    // Update count UI
    noteCount.textContent = `${filteredNotes.length} note${filteredNotes.length !== 1 ? 's' : ''}`;

    if (filteredNotes.length === 0) {
        notesGrid.innerHTML = '';
        emptyState.classList.remove('hidden');
    } else {
        emptyState.classList.add('hidden');
        notesGrid.innerHTML = filteredNotes.map(note => createNoteCard(note)).join('');
        
        // Attach card click events
        document.querySelectorAll('.note-card').forEach(card => {
            card.addEventListener('click', (e) => {
                // Ignore if clicked on favorite icon specifically
                if (e.target.closest('.note-card-star')) {
                    const id = parseInt(card.getAttribute('data-id'));
                    toggleFavorite(id);
                    e.stopPropagation();
                    return;
                }
                openModal(parseInt(card.getAttribute('data-id')));
            });
        });
    }
}

function createNoteCard(note) {
    const date = new Date(note.updatedAt || note.createdAt).toLocaleDateString('en-US', {
        month: 'short', day: 'numeric', year: 'numeric'
    });
    
    return `
        <div class="note-card" data-id="${note.id}" style="--note-color: ${note.color || 'var(--primary)'}">
            <div class="note-card-header">
                <h3 class="note-card-title">${escapeHTML(note.title) || 'Untitled Note'}</h3>
                <i class="fa-solid fa-star note-card-star ${note.isFavorite ? 'active' : ''}" title="${note.isFavorite ? 'Unfavorite' : 'Favorite'}"></i>
            </div>
            <div class="note-card-content">${escapeHTML(note.content)}</div>
            <div class="note-card-footer">
                <div class="note-date">
                    <i class="fa-regular fa-calendar"></i> ${date}
                </div>
            </div>
        </div>
    `;
}

// Note Management
function openModal(id = null) {
    editingNoteId = id;
    
    if (id) {
        // Edit existing note
        const note = notes.find(n => n.id === id);
        if (note) {
            noteTitleInput.value = note.title;
            noteContentInput.value = note.content;
            
            if (note.isFavorite) {
                favoriteToggleBtn.classList.add('active');
                favoriteToggleBtn.innerHTML = '<i class="fa-solid fa-star"></i>';
            } else {
                favoriteToggleBtn.classList.remove('active');
                favoriteToggleBtn.innerHTML = '<i class="fa-regular fa-star"></i>';
            }
            
            selectPickerColor(note.color);
            deleteNoteBtn.style.display = 'flex';
        }
    } else {
        // Create new note
        noteTitleInput.value = '';
        noteContentInput.value = '';
        favoriteToggleBtn.classList.remove('active');
        favoriteToggleBtn.innerHTML = '<i class="fa-regular fa-star"></i>';
        selectPickerColor(noteColors[0].value);
        deleteNoteBtn.style.display = 'none';
        
        // Auto focus title on new note
        setTimeout(() => noteTitleInput.focus(), 100);
    }
    
    noteModal.classList.add('active');
}

function closeModal() {
    noteModal.classList.remove('active');
    editingNoteId = null;
    document.querySelector('.modal-header').style.borderBottomColor = 'var(--border)';
}

function saveNote() {
    const title = noteTitleInput.value.trim();
    const content = noteContentInput.value.trim();
    const isFavorite = favoriteToggleBtn.classList.contains('active');
    
    if (!title && !content) {
        showToast('Please enter a title or content to save.', 'error');
        return;
    }

    const timestamp = Date.now();

    if (editingNoteId) {
        // Update
        const index = notes.findIndex(n => n.id === editingNoteId);
        if (index !== -1) {
            notes[index] = {
                ...notes[index],
                title,
                content,
                isFavorite,
                color: selectedColor,
                updatedAt: timestamp
            };
            showToast('Note updated successfully!');
        }
    } else {
        // Create
        const newNote = {
            id: timestamp,
            title,
            content,
            isFavorite,
            color: selectedColor,
            createdAt: timestamp,
            updatedAt: timestamp
        };
        notes.unshift(newNote); // Add to beginning
        showToast('Note created successfully!');
    }

    saveToStorage();
    renderNotes();
    closeModal();
}

function deleteNote() {
    if (!editingNoteId) return;
    
    if (confirm('Are you sure you want to delete this note?')) {
        notes = notes.filter(n => n.id !== editingNoteId);
        saveToStorage();
        renderNotes();
        closeModal();
        showToast('Note deleted.', 'info');
    }
}

function toggleFavorite(id) {
    const index = notes.findIndex(n => n.id === id);
    if (index !== -1) {
        notes[index].isFavorite = !notes[index].isFavorite;
        saveToStorage();
        renderNotes();
    }
}

function toggleModalFavorite() {
    favoriteToggleBtn.classList.toggle('active');
    if (favoriteToggleBtn.classList.contains('active')) {
        favoriteToggleBtn.innerHTML = '<i class="fa-solid fa-star"></i>';
    } else {
        favoriteToggleBtn.innerHTML = '<i class="fa-regular fa-star"></i>';
    }
}

// Storage Management
function saveToStorage() {
    localStorage.setItem('lumina_notes', JSON.stringify(notes));
    updateStorageInfo();
}

function updateStorageInfo() {
    // Very rough estimation: 1 char is ~2 bytes
    const str = localStorage.getItem('lumina_notes') || '';
    const bytes = str.length * 2;
    // localStorage normally limit is ~5MB (5,242,880 bytes)
    const MAX_BYTES = 5242880; 
    
    let percentage = (bytes / MAX_BYTES) * 100;
    
    // Cap at 100% just in case
    if (percentage > 100) percentage = 100;
    
    // format as kb
    let displayPercentage = percentage < 0.1 ? '<0.1' : percentage.toFixed(1);
    
    storageUsed.textContent = `${displayPercentage}%`;
    storageProgress.style.width = `${percentage}%`;
    
    // Change color if approaching limit
    if (percentage > 80) {
        storageProgress.style.background = 'var(--danger)';
    } else {
        storageProgress.style.background = 'linear-gradient(90deg, var(--primary), #a855f7)';
    }
}

// Utility
function showToast(message, type = 'success') {
    const toast = document.createElement('div');
    toast.className = 'toast';
    
    const icon = type === 'success' ? 'fa-check-circle' : 'fa-info-circle';
    const color = type === 'success' ? '#10b981' : 'var(--primary)';
    
    toast.innerHTML = `
        <i class="fa-solid ${icon}" style="color: ${color}; font-size: 1.25rem;"></i>
        <span>${message}</span>
    `;
    
    toastContainer.appendChild(toast);
    
    setTimeout(() => {
        toast.classList.add('fade-out');
        setTimeout(() => toast.remove(), 300);
    }, 3000);
}

function escapeHTML(str) {
    if (!str) return '';
    return str
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}

// Start application
init();
