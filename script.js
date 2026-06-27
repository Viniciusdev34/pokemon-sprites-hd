// PokéAPI Base URL
const API_BASE_URL = 'https://pokeapi.co/api/v2';

// Type translations
const typeTranslations = {
    normal: 'Normal',
    fire: 'Fogo',
    water: 'Água',
    electric: 'Elétrico',
    grass: 'Planta',
    ice: 'Gelo',
    fighting: 'Lutador',
    poison: 'Venenoso',
    ground: 'Terra',
    flying: 'Voador',
    psychic: 'Psíquico',
    bug: 'Inseto',
    rock: 'Pedra',
    ghost: 'Fantasma',
    dragon: 'Dragão',
    dark: 'Sombrio',
    steel: 'Aço',
    fairy: 'Fada'
};

// Stat translations
const statTranslations = {
    hp: 'HP',
    attack: 'Ataque',
    defense: 'Defesa',
    'special-attack': 'At. Especial',
    'special-defense': 'Def. Especial',
    speed: 'Velocidade'
};

// HD Battle Sprites (PokeMMO mod) hosted in this repo under /sprites
const HD_SPRITE_BASE = 'sprites';
const HD_MAX_ID = 706;
// IDs that only ship gendered HD sprites ({id}-front-n-m.gif), no plain {id}-front-n.gif
const HD_GENDERED_ONLY = new Set([3,12,19,20,25,26,41,42,44,45,64,65,84,85,97,111,112,118,119,123,129,130,154,165,166,178,185,186,190,194,198,202,203,207,208,212,214,215,217,221,224,229,232,256,257,267,269,272,274,275,307,308,315,316,317,322,323,332,350,369,396,397,398,400,401,402,403,404,405,407,415,417,424,443,444,445,449,450,453,454,456,457,459,460,461,464,465,473,521,592,593]);

// Returns the HD sprite URL for a Pokémon id, or null if not covered by the mod
function hdSpriteUrl(id) {
    if (!id || id > HD_MAX_ID) return null;
    const suffix = HD_GENDERED_ONLY.has(id) ? '-front-n-m.gif' : '-front-n.gif';
    return `${HD_SPRITE_BASE}/${id}${suffix}`;
}

// Builds an <img> using the HD sprite with graceful fallback to a PokéAPI sprite
function spriteImg(id, name, fallbackUrl, style) {
    const hd = hdSpriteUrl(id);
    const src = hd || fallbackUrl || '';
    const fb = (hd && fallbackUrl) ? fallbackUrl : '';
    return `<img src="${src}" alt="${name}" data-fallback="${fb}" ` +
        `onerror="this.onerror=null; if(this.dataset.fallback){this.src=this.dataset.fallback;}" ` +
        `style="${style}">`;
}

// State management
let currentPokemon = null;
let compareList = [];
let currentTypeFilter = 'all';

// DOM Elements
const searchInput = document.querySelector('.search-bar input');
const typeFilters = document.querySelectorAll('.type-filter');
const pokemonGrid = document.querySelector('.pokemon-grid');
const pokemonDetail = document.querySelector('.pokemon-detail');

// Initialize
document.addEventListener('DOMContentLoaded', () => {
    loadPokemon(25); // Load Charizard by default
    setupEventListeners();
});

// Setup event listeners
function setupEventListeners() {
    // Search functionality
    searchInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
            searchPokemon(searchInput.value);
        }
    });

    // Keyboard shortcut Ctrl+K
    document.addEventListener('keydown', (e) => {
        if (e.ctrlKey && e.key === 'k') {
            e.preventDefault();
            searchInput.focus();
        }
    });

    // Type filters
    typeFilters.forEach(filter => {
        filter.addEventListener('click', () => {
            const type = filter.textContent.toLowerCase();
            filterByType(type);
            
            // Update active state
            typeFilters.forEach(f => f.classList.remove('active'));
            filter.classList.add('active');
        });
    });

    // Clear button in explorer
    const clearBtn = document.querySelector('.explorer-search .clear-btn');
    if (clearBtn) {
        clearBtn.addEventListener('click', () => {
            document.querySelector('.explorer-search input').value = '';
            filterByType('all');
            typeFilters.forEach(f => f.classList.remove('active'));
            typeFilters[0].classList.add('active');
        });
    }

    // Clear comparison button
    const clearCompareBtn = document.querySelector('.compare-header .clear-btn');
    if (clearCompareBtn) {
        clearCompareBtn.addEventListener('click', clearComparison);
    }

    // Event delegation for evolution chain clicks
    document.addEventListener('click', (event) => {
        const item = event.target.closest('.evolution-item');
        if (item && item.dataset.id) {
            const id = parseInt(item.dataset.id);
            console.log('Clicked evolution item with ID:', id);
            loadPokemon(id);
        }
    });
}

// Fetch Pokémon data
async function fetchPokemon(nameOrId) {
    try {
        const param = typeof nameOrId === 'number' ? nameOrId : nameOrId.toLowerCase();
        const response = await fetch(`${API_BASE_URL}/pokemon/${param}`);
        if (!response.ok) throw new Error('Pokémon not found');
        return await response.json();
    } catch (error) {
        console.error('Error fetching Pokémon:', error);
        return null;
    }
}

// Fetch Pokémon species data (for description)
async function fetchPokemonSpecies(id) {
    try {
        const response = await fetch(`${API_BASE_URL}/pokemon-species/${id}`);
        if (!response.ok) throw new Error('Species data not found');
        return await response.json();
    } catch (error) {
        console.error('Error fetching species:', error);
        return null;
    }
}

// Fetch Pokémon by type
async function fetchPokemonByType(type) {
    try {
        const response = await fetch(`${API_BASE_URL}/type/${type}`);
        if (!response.ok) throw new Error('Type not found');
        return await response.json();
    } catch (error) {
        console.error('Error fetching Pokémon by type:', error);
        return null;
    }
}

// Fetch move data
async function fetchMove(moveName) {
    try {
        const response = await fetch(`${API_BASE_URL}/move/${moveName}`);
        if (!response.ok) throw new Error('Move not found');
        return await response.json();
    } catch (error) {
        console.error('Error fetching move:', error);
        return null;
    }
}

// Show loading overlay
function showLoading() {
    const existingOverlay = document.querySelector('.loading-overlay');
    if (!existingOverlay) {
        const overlay = document.createElement('div');
        overlay.className = 'loading-overlay';
        overlay.innerHTML = '<div class="loading-spinner"></div>';
        document.body.appendChild(overlay);
    }
}

// Hide loading overlay
function hideLoading() {
    const overlay = document.querySelector('.loading-overlay');
    if (overlay) {
        overlay.remove();
    }
}

// Load and display Pokémon
async function loadPokemon(nameOrId) {
    console.log('Loading Pokémon with:', nameOrId, 'Type:', typeof nameOrId);
    showLoading();
    
    const pokemon = await fetchPokemon(nameOrId);
    console.log('Fetched Pokémon:', pokemon);
    
    if (!pokemon) {
        hideLoading();
        alert('Pokémon não encontrado!');
        return;
    }

    const species = await fetchPokemonSpecies(pokemon.id);
    currentPokemon = pokemon;
    
    await displayPokemonDetail(pokemon, species);
    hideLoading();
}

// Make loadPokemon globally accessible for onclick handlers
window.loadPokemon = loadPokemon;

// Search Pokémon
async function searchPokemon(query) {
    if (!query.trim()) return;
    await loadPokemon(query);
}

// Display Pokémon detail
async function displayPokemonDetail(pokemon, species) {
    // Get Portuguese description
    let description = 'Descrição não disponível.';
    if (species && species.flavor_text_entries) {
        const portugueseEntry = species.flavor_text_entries.find(
            entry => entry.language.name === 'en'
        );
        if (portugueseEntry) {
            description = portugueseEntry.flavor_text.replace(/\f/g, ' ');
        }
    }

    // Add fade-in animation to pokemon detail
    const pokemonDetail = document.querySelector('.pokemon-detail');
    pokemonDetail.classList.remove('fade-in');
    void pokemonDetail.offsetWidth; // Trigger reflow
    pokemonDetail.classList.add('fade-in');

    // Update header
    document.querySelector('.pokemon-title h1').textContent = 
        pokemon.name.charAt(0).toUpperCase() + pokemon.name.slice(1);
    document.querySelector('.pokemon-number').textContent = `#${String(pokemon.id).padStart(3, '0')}`;

    // Update types
    const typesContainer = document.querySelector('.pokemon-types');
    typesContainer.innerHTML = pokemon.types.map(type => 
        `<span class="type type-${type.type.name}">${typeTranslations[type.type.name] || type.type.name}</span>`
    ).join('');

    // Update description
    document.querySelector('.pokemon-description').textContent = description;

    // Update attributes
    const height = (pokemon.height / 10).toFixed(1);
    const weight = (pokemon.weight / 10).toFixed(1);
    document.querySelector('.pokemon-attributes').innerHTML = `
        <div class="attribute">
            <span class="attribute-label">Altura</span>
            <span class="attribute-value">${height}m</span>
        </div>
        <div class="attribute">
            <span class="attribute-label">Peso</span>
            <span class="attribute-value">${weight}kg</span>
        </div>
        <div class="attribute">
            <span class="attribute-label">Categoria</span>
            <span class="attribute-value">${species?.genera?.find(g => g.language.name === 'en')?.genus || 'Desconhecido'}</span>
        </div>
        <div class="attribute">
            <span class="attribute-label">Habilidade</span>
            <span class="attribute-value">${pokemon.abilities[0]?.ability.name.charAt(0).toUpperCase() + pokemon.abilities[0]?.ability.name.slice(1) || 'Desconhecido'}</span>
        </div>
    `;

    // Update stats
    const statsContainer = document.querySelector('.stats-grid');
    const totalStats = pokemon.stats.reduce((sum, stat) => sum + stat.base_stat, 0);
    
    statsContainer.innerHTML = pokemon.stats.map(stat => `
        <div class="stat-item">
            <span class="stat-label">${statTranslations[stat.stat.name] || stat.stat.name}</span>
            <div class="stat-bar">
                <div class="stat-fill" style="width: ${Math.min((stat.base_stat / 255) * 100, 100)}%"></div>
            </div>
            <span class="stat-value">${stat.base_stat}</span>
        </div>
    `).join('') + `
        <div class="stat-item total">
            <span class="stat-label">Total</span>
            <div class="stat-bar">
                <div class="stat-fill total-fill" style="width: ${Math.min((totalStats / 600) * 100, 100)}%"></div>
            </div>
            <span class="stat-value">${totalStats}</span>
        </div>
    `;

    // Update moves (first 4) with their actual types
    const movesContainer = document.querySelector('.moves-grid');
    const movesWithTypes = await Promise.all(
        pokemon.moves.slice(0, 4).map(async (move) => {
            const moveData = await fetchMove(move.move.name);
            return {
                name: move.move.name,
                type: moveData?.type?.name || pokemon.types[0].type.name,
                power: moveData?.power || '-'
            };
        })
    );

    movesContainer.innerHTML = movesWithTypes.map(move => `
        <div class="move-item">
            <span class="move-name">${move.name.charAt(0).toUpperCase() + move.name.slice(1).replace(/-/g, ' ')}</span>
            <span class="move-type type-${move.type}">${typeTranslations[move.type] || move.type}</span>
            <span class="move-power">${move.power}</span>
        </div>
    `).join('');

    // Update abilities
    const abilitiesContainer = document.querySelector('.abilities-grid');
    abilitiesContainer.innerHTML = pokemon.abilities.map(ability => `
        <div class="ability-item">
            <span class="ability-name">${ability.ability.name.charAt(0).toUpperCase() + ability.ability.name.slice(1).replace(/-/g, ' ')}</span>
            <p class="ability-desc">${ability.is_hidden ? '(Oculta)' : ''}</p>
        </div>
    `).join('');

    // Update type interactions
    updateTypeInteractions(pokemon.types.map(t => t.type.name));

    // Update sprite: prefer the HD Battle Sprites mod, fall back to PokéAPI sprites
    const showdownSprite = pokemon.sprites.other?.showdown?.front_default;
    const home3DSprite = pokemon.sprites.other?.home?.front_default;
    const staticSprite = pokemon.sprites.other['official-artwork'].front_default || pokemon.sprites.front_default;
    const fallbackUrl = showdownSprite || home3DSprite || staticSprite;
    const imageStyle = 'width: 450px; height: 450px; object-fit: contain; image-rendering: auto;';

    document.querySelector('.pokemon-sprite').innerHTML = (hdSpriteUrl(pokemon.id) || fallbackUrl)
        ? spriteImg(pokemon.id, pokemon.name, fallbackUrl, imageStyle)
        : '🐉';

    // Load evolution chain
    loadEvolutionChain(pokemon.id, species);
}

// Update type interactions
async function updateTypeInteractions(types) {
    const typeData = await fetch(`${API_BASE_URL}/type/${types[0]}`);
    if (!typeData.ok) return;

    const data = await typeData.json();
    const interactions = data.damage_relations;

    const weaknessesContainer = document.querySelector('.interaction-section:nth-child(1) .interaction-grid');
    const resistancesContainer = document.querySelector('.interaction-section:nth-child(2) .interaction-grid');
    const immunitiesContainer = document.querySelector('.interaction-section:nth-child(3) .interaction-grid');

    // Weaknesses (double damage from)
    weaknessesContainer.innerHTML = interactions.double_damage_from.map(type => {
        const multiplier = types.includes(type.name) ? 'x4' : 'x2';
        const badgeClass = types.includes(type.name) ? 'x4' : 'x2';
        return `<span class="interaction-badge ${badgeClass}">${typeTranslations[type.name] || type.name} ${multiplier}</span>`;
    }).join('');

    // Resistances (half damage from)
    resistancesContainer.innerHTML = interactions.half_damage_from.map(type => {
        const multiplier = types.filter(t => t === type.name).length > 1 ? '¼' : '½';
        const badgeClass = types.filter(t => t === type.name).length > 1 ? 'quarter' : 'half';
        return `<span class="interaction-badge ${badgeClass}">${typeTranslations[type.name] || type.name} ${multiplier}</span>`;
    }).join('');

    // Immunities (no damage from)
    immunitiesContainer.innerHTML = interactions.no_damage_from.map(type => 
        `<span class="interaction-badge immune">${typeTranslations[type.name] || type.name} 🛡️</span>`
    ).join('');
}

// Filter by type
async function filterByType(type) {
    currentTypeFilter = type;
    
    if (type === 'all') {
        // Load first 20 Pokémon
        loadPokemonGrid();
        return;
    }

    const typeData = await fetchPokemonByType(type);
    if (!typeData) return;

    const sectionTitle = document.querySelector('.section-title');
    sectionTitle.textContent = `Pokémon do tipo ${typeTranslations[type] || type}`;

    // Display Pokémon grid
    pokemonGrid.innerHTML = typeData.pokemon.slice(0, 12).map(p => {
        const id = parseInt(p.pokemon.url.split('/').filter(Boolean).pop());
        return `
            <div class="pokemon-card" onclick="window.loadPokemon(${id})">
                <div class="card-img">
                    <img src="https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${id}.png" 
                         alt="${p.pokemon.name}" 
                         style="width: 80px; height: 80px; object-fit: contain;">
                </div>
                <span class="card-number">#${String(id).padStart(3, '0')}</span>
                <span class="card-name">${p.pokemon.name.charAt(0).toUpperCase() + p.pokemon.name.slice(1)}</span>
            </div>
        `;
    }).join('');
}

// Load Pokémon grid (default)
async function loadPokemonGrid() {
    const sectionTitle = document.querySelector('.section-title');
    sectionTitle.textContent = 'Pokémon';

    pokemonGrid.innerHTML = '';
    for (let i = 1; i <= 12; i++) {
        const pokemon = await fetchPokemon(i);
        if (pokemon) {
            pokemonGrid.innerHTML += `
                <div class="pokemon-card" onclick="window.loadPokemon(${pokemon.id})">
                    <div class="card-img">
                        <img src="${pokemon.sprites.front_default}" 
                             alt="${pokemon.name}" 
                             style="width: 80px; height: 80px; object-fit: contain;">
                    </div>
                    <span class="card-number">#${String(pokemon.id).padStart(3, '0')}</span>
                    <span class="card-name">${pokemon.name.charAt(0).toUpperCase() + pokemon.name.slice(1)}</span>
                </div>
            `;
        }
    }
}

// Add Pokémon to comparison
async function addToCompare(pokemonId) {
    if (compareList.length >= 2) {
        alert('Você só pode comparar até 2 Pokémon por vez.');
        return;
    }

    const pokemon = await fetchPokemon(pokemonId);
    if (!pokemon) return;

    if (compareList.find(p => p.id === pokemon.id)) {
        alert('Este Pokémon já está na comparação.');
        return;
    }

    compareList.push(pokemon);
    updateComparisonDisplay();
}

// Update comparison display
function updateComparisonDisplay() {
    const comparisonGrid = document.querySelector('.comparison-grid');
    
    if (compareList.length === 0) {
        comparisonGrid.innerHTML = '<p>Selecione Pokémon para comparar</p>';
        return;
    }

    comparisonGrid.innerHTML = compareList.map(pokemon => {
        const totalStats = pokemon.stats.reduce((sum, stat) => sum + stat.base_stat, 0);
        const fallbackUrl = pokemon.sprites.other['official-artwork'].front_default ||
                         pokemon.sprites.front_default;

        return `
            <div class="compare-card">
                <div class="compare-img">
                    ${spriteImg(pokemon.id, pokemon.name, fallbackUrl, 'width: 120px; height: 120px; object-fit: contain;')}
                </div>
                <h3>${pokemon.name.charAt(0).toUpperCase() + pokemon.name.slice(1)}</h3>
                <span class="compare-number">#${String(pokemon.id).padStart(3, '0')}</span>
                <div class="compare-stats">
                    ${pokemon.stats.map(stat => `
                        <div class="compare-stat">
                            <span>${statTranslations[stat.stat.name] || stat.stat.name}</span>
                            <div class="compare-bar">
                                <div class="compare-fill" style="width: ${Math.min((stat.base_stat / 255) * 100, 100)}%"></div>
                            </div>
                            <span>${stat.base_stat}</span>
                        </div>
                    `).join('')}
                    <div class="compare-stat total">
                        <span>Total</span>
                        <div class="compare-bar">
                            <div class="compare-fill total-fill" style="width: ${Math.min((totalStats / 600) * 100, 100)}%"></div>
                        </div>
                        <span>${totalStats}</span>
                    </div>
                </div>
            </div>
        `;
    }).join('');

    // Update analysis
    updateComparisonAnalysis();
}

// Update comparison analysis
function updateComparisonAnalysis() {
    const analysisContainer = document.querySelector('.comparison-analysis p');
    
    if (compareList.length < 2) {
        analysisContainer.textContent = 'Adicione mais Pokémon para ver a análise completa.';
        return;
    }

    const [p1, p2] = compareList;
    const total1 = p1.stats.reduce((sum, stat) => sum + stat.base_stat, 0);
    const total2 = p2.stats.reduce((sum, stat) => sum + stat.base_stat, 0);

    const name1 = p1.name.charAt(0).toUpperCase() + p1.name.slice(1);
    const name2 = p2.name.charAt(0).toUpperCase() + p2.name.slice(1);

    let analysis = '';
    
    if (total1 > total2) {
        analysis = `${name1} é mais forte que ${name2} com um total de ${total1} contra ${total2}. `;
    } else if (total2 > total1) {
        analysis = `${name2} é mais forte que ${name1} com um total de ${total2} contra ${total1}. `;
    } else {
        analysis = `${name1} e ${name2} têm o mesmo total de estatísticas (${total1}). `;
    }

    // Compare individual stats
    const attackDiff = p2.stats.find(s => s.stat.name === 'attack').base_stat - 
                      p1.stats.find(s => s.stat.name === 'attack').base_stat;
    
    if (Math.abs(attackDiff) > 0) {
        const stronger = attackDiff > 0 ? name2 : name1;
        analysis += `${stronger} tem maior ataque. `;
    }

    analysisContainer.textContent = analysis;
}

// Clear comparison
function clearComparison() {
    compareList = [];
    updateComparisonDisplay();
}

// Load evolution chain
async function loadEvolutionChain(pokemonId, species) {
    const evolutionChain = document.querySelector('.evolution-chain');
    
    if (!species || !species.evolution_chain) {
        evolutionChain.innerHTML = `
            <div class="evolution-item active">
                <div class="evolution-img">
                    <img src="https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${pokemonId}.png" 
                         alt="Current" 
                         style="width: 50px; height: 50px; object-fit: contain;">
                </div>
                <span>${currentPokemon.name.charAt(0).toUpperCase() + currentPokemon.name.slice(1)}</span>
            </div>
        `;
        return;
    }

    try {
        const evolutionUrl = species.evolution_chain.url;
        const evolutionResponse = await fetch(evolutionUrl);
        const evolutionData = await evolutionResponse.json();

        // Extract all Pokémon from the evolution chain
        const evolutions = [];
        
        function extractEvolutions(chain) {
            const pokemonName = chain.species.name;
            const pokemonId = chain.species.url.split('/').filter(Boolean).pop();
            evolutions.push({ name: pokemonName, id: pokemonId });
            
            if (chain.evolves_to && chain.evolves_to.length > 0) {
                chain.evolves_to.forEach(evo => extractEvolutions(evo));
            }
        }
        
        extractEvolutions(evolutionData.chain);
        console.log('Extracted evolutions:', evolutions);

        // If only one evolution (no evolution chain), show message
        if (evolutions.length === 1) {
            evolutionChain.innerHTML = `
                <div class="evolution-item active">
                    <div class="evolution-img">
                        <img src="https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${evolutions[0].id}.png" 
                             alt="${evolutions[0].name}" 
                             style="width: 50px; height: 50px; object-fit: contain;">
                    </div>
                    <span>${evolutions[0].name.charAt(0).toUpperCase() + evolutions[0].name.slice(1)}</span>
                </div>
                <span style="color: var(--text-gray-400); font-size: 0.85rem;">Este Pokémon não evolui</span>
            `;
            return;
        }

        // Display full evolution chain
        evolutionChain.innerHTML = evolutions.map((evo, index) => {
            const isActive = evo.name === currentPokemon.name;
            const pokemonId = parseInt(evo.id);
            return `
                <div class="evolution-item ${isActive ? 'active' : ''}" data-id="${pokemonId}" style="cursor: pointer;">
                    <div class="evolution-img">
                        <img src="https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${evo.id}.png" 
                             alt="${evo.name}" 
                             style="width: 50px; height: 50px; object-fit: contain;">
                    </div>
                    <span>${evo.name.charAt(0).toUpperCase() + evo.name.slice(1)}</span>
                </div>
                ${index < evolutions.length - 1 ? '<span class="evolution-arrow">→</span>' : ''}
            `;
        }).join('');
    } catch (error) {
        console.error('Error loading evolution chain:', error);
        evolutionChain.innerHTML = `
            <div class="evolution-item active">
                <div class="evolution-img">
                    <img src="https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${pokemonId}.png" 
                         alt="Current" 
                         style="width: 50px; height: 50px; object-fit: contain;">
                </div>
                <span>${currentPokemon.name.charAt(0).toUpperCase() + currentPokemon.name.slice(1)}</span>
            </div>
        `;
    }
}

// Tab functionality
document.querySelectorAll('.tab').forEach(tab => {
    tab.addEventListener('click', () => {
        document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
        tab.classList.add('active');
        // Add logic to show/hide content based on tab
    });
});
