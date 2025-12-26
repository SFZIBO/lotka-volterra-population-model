// Global variables to store model data and chart instances
let modelData = null;
let populationChart = null;
let phaseChart = null;

// Fetch model information from the backend
async function fetchModelInfo() {
    try {
        const response = await fetch('/model-info');
        if (!response.ok) {
            throw new Error('Failed to fetch model info');
        }
        
        const data = await response.json();
        modelData = data;
        window.modelData = data; // Make available globally
        
        // Update model info display
        document.getElementById('prey-species').textContent = data.species.prey || 'Least Killifish (Heterandria formosa)';
        document.getElementById('predator-species').textContent = data.species.predator || 'Eastern Mosquitofish (Gambusia holbrooki)';
        document.getElementById('model-version').textContent = data.version || '1.0';
        document.getElementById('training-date').textContent = data.training_date || 'Unknown';
        
        // Format MSE values with 4 decimal places
        const metrics = data.performance_metrics || {};
        document.getElementById('prey-mse').textContent = metrics.prey_mse ? parseFloat(metrics.prey_mse).toFixed(4) : '0.0000';
        document.getElementById('predator-mse').textContent = metrics.predator_mse ? parseFloat(metrics.predator_mse).toFixed(4) : '0.0000';
        
        // Update explanation section
        document.getElementById('prey-species-explanation').textContent = data.species.prey || 'Least Killifish';
        document.getElementById('predator-species-explanation').textContent = data.species.predator || 'Eastern Mosquitofish';
        
        // Set default values in form
        if (data.initial_conditions) {
            document.getElementById('initial-prey').value = parseFloat(data.initial_conditions.prey).toFixed(2);
            document.getElementById('initial-predator').value = parseFloat(data.initial_conditions.predator).toFixed(2);
        }
        
        console.log('Model info loaded successfully:', data);
    } catch (error) {
        console.error('Error fetching model info:', error);
        updateStatus('Gagal memuat informasi model: ' + error.message, 'error');
    }
}

// Setup event listeners
function setupEventListeners() {
    // Run simulation button
    document.getElementById('run-simulation').addEventListener('click', runSimulation);
    
    // Reset defaults button
    document.getElementById('reset-defaults').addEventListener('click', resetDefaults);
    
    // Form submission handling
    document.getElementById('simulation-form').addEventListener('submit', function(e) {
        e.preventDefault();
        runSimulation();
    });
}

// Run simulation with current parameters
async function runSimulation() {
    const statusElement = document.getElementById('status-text');
    const indicatorElement = document.getElementById('status-indicator');
    
    // Update status to loading
    updateStatus('Menjalankan simulasi...', 'warning');
    indicatorElement.className = 'status-indicator';
    
    try {
        // Get form values
        const initialPrey = parseFloat(document.getElementById('initial-prey').value);
        const initialPredator = parseFloat(document.getElementById('initial-predator').value);
        const timeRange = document.getElementById('time-range').value;
        const numPoints = parseInt(document.getElementById('num-points').value);
        
        // Validate inputs
        if (isNaN(initialPrey) || initialPrey <= 0) {
            throw new Error('Populasi awal mangsa harus berupa angka positif');
        }
        if (isNaN(initialPredator) || initialPredator <= 0) {
            throw new Error('Populasi awal predator harus berupa angka positif');
        }
        if (!timeRange.match(/^\s*\d+(\.\d+)?\s*,\s*\d+(\.\d+)?\s*$/)) {
            throw new Error('Rentang waktu harus dalam format "mulai,akhir" (contoh: 0,10)');
        }
        if (isNaN(numPoints) || numPoints < 10 || numPoints > 200) {
            throw new Error('Jumlah titik data harus antara 10-200');
        }
        
        // Prepare request data
        const requestData = {
            initial_prey: initialPrey,
            initial_predator: initialPredator,
            time_range: timeRange,
            num_points: numPoints
        };
        
        console.log('Sending simulation request:', requestData);
        
        // Make API request
        const response = await fetch('/predict', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(requestData)
        });
        
        if (!response.ok) {
            const errorData = await response.json();
            throw new Error(errorData.error || 'Simulasi gagal');
        }
        
        const result = await response.json();
        console.log('Simulation result:', result);
        
        if (!result.success) {
            throw new Error('Simulasi gagal: ' + (result.message || 'Unknown error'));
        }
        
        // Update charts with results
        updateCharts(result);
        
        // Update status to success
        updateStatus('Simulasi berhasil!', 'success');
        indicatorElement.className = 'status-indicator success';
        
    } catch (error) {
        console.error('Simulation error:', error);
        updateStatus('Error: ' + error.message, 'error');
        indicatorElement.className = 'status-indicator error';
    }
}

// Update charts with simulation results
function updateCharts(result) {
    // Population chart (time series)
    const populationData = [
        {
            x: result.time,
            y: result.prey,
            type: 'scatter',
            mode: 'lines+markers',
            name: 'Populasi Mangsa',
            line: { color: '#2ecc71', width: 3 },
            marker: { size: 8, color: '#27ae60' },
            hovertemplate: 'Waktu: %{x}<br>Populasi Mangsa: %{y:.2f}<extra></extra>'
        },
        {
            x: result.time,
            y: result.predator,
            type: 'scatter',
            mode: 'lines+markers',
            name: 'Populasi Predator',
            line: { color: '#e74c3c', width: 3 },
            marker: { size: 8, color: '#c0392b' },
            hovertemplate: 'Waktu: %{x}<br>Populasi Predator: %{y:.2f}<extra></extra>'
        }
    ];
    
    const populationLayout = {
        title: {
            text: 'Dinamika Populasi Seiring Waktu',
            font: { size: 18, family: 'Merriweather' }
        },
        xaxis: {
            title: 'Waktu',
            gridcolor: '#e0e0e0',
            zerolinecolor: '#969696'
        },
        yaxis: {
            title: 'Kepadatan Populasi',
            gridcolor: '#e0e0e0',
            zerolinecolor: '#969696'
        },
        hovermode: 'closest',
        plot_bgcolor: '#f8f9fa',
        paper_bgcolor: 'white',
        margin: { t: 40, r: 20, b: 40, l: 60 },
        showlegend: true,
        legend: {
            orientation: 'h',
            yanchor: 'bottom',
            y: 1.02,
            xanchor: 'right',
            x: 1
        },
        shapes: [
            {
                type: 'line',
                x0: Math.min(...result.time),
                x1: Math.max(...result.time),
                y0: result.equilibrium.prey,
                y1: result.equilibrium.prey,
                line: {
                    color: '#2ecc71',
                    width: 1,
                    dash: 'dash'
                },
                opacity: 0.7
            },
            {
                type: 'line',
                x0: Math.min(...result.time),
                x1: Math.max(...result.time),
                y0: result.equilibrium.predator,
                y1: result.equilibrium.predator,
                line: {
                    color: '#e74c3c',
                    width: 1,
                    dash: 'dash'
                },
                opacity: 0.7
            }
        ],
        annotations: [
            {
                x: Math.max(...result.time),
                y: result.equilibrium.prey,
                xanchor: 'right',
                yanchor: 'bottom',
                text: 'Titik Keseimbangan Mangsa',
                showarrow: false,
                font: { color: '#2ecc71', size: 10 }
            },
            {
                x: Math.max(...result.time),
                y: result.equilibrium.predator,
                xanchor: 'right',
                yanchor: 'top',
                text: 'Titik Keseimbangan Predator',
                showarrow: false,
                font: { color: '#e74c3c', size: 10 }
            }
        ]
    };
    
    // Phase chart (predator vs prey)
    const phaseData = [
        {
            x: result.prey,
            y: result.predator,
            type: 'scatter',
            mode: 'lines+markers',
            name: 'Trajektori Fase',
            line: { color: '#3498db', width: 3 },
            marker: {
                size: 8,
                color: result.time,
                colorscale: 'Viridis',
                showscale: true,
                colorbar: {
                    title: 'Waktu',
                    titleside: 'right'
                }
            },
            hovertemplate: 'Mangsa: %{x:.2f}<br>Predator: %{y:.2f}<br>Waktu: %{text}<extra></extra>',
            text: result.time
        }
    ];
    
    const phaseLayout = {
        title: {
            text: 'Diagram Fase: Hubungan Predator vs Mangsa',
            font: { size: 18, family: 'Merriweather' }
        },
        xaxis: {
            title: 'Kepadatan Populasi Mangsa',
            gridcolor: '#e0e0e0',
            zerolinecolor: '#969696'
        },
        yaxis: {
            title: 'Kepadatan Populasi Predator',
            gridcolor: '#e0e0e0',
            zerolinecolor: '#969696'
        },
        hovermode: 'closest',
        plot_bgcolor: '#f8f9fa',
        paper_bgcolor: 'white',
        margin: { t: 40, r: 20, b: 40, l: 60 },
        showlegend: false,
        shapes: [
            {
                type: 'circle',
                x0: result.equilibrium.prey - 0.5,
                x1: result.equilibrium.prey + 0.5,
                y0: result.equilibrium.predator - 0.5,
                y1: result.equilibrium.predator + 0.5,
                line: { color: '#9b59b6', width: 2 },
                fillcolor: 'rgba(155, 89, 182, 0.1)'
            }
        ],
        annotations: [
            {
                x: result.equilibrium.prey,
                y: result.equilibrium.predator,
                xanchor: 'center',
                yanchor: 'middle',
                text: 'Titik Keseimbangan',
                showarrow: false,
                font: { color: '#9b59b6', size: 12, weight: 'bold' },
                bgcolor: 'rgba(255, 255, 255, 0.8)',
                bordercolor: '#9b59b6',
                borderwidth: 1
            }
        ]
    };
    
    // Create or update charts
    if (populationChart) {
        Plotly.react('population-chart', populationData, populationLayout);
        Plotly.react('phase-chart', phaseData, phaseLayout);
    } else {
        Plotly.newPlot('population-chart', populationData, populationLayout, { responsive: true });
        Plotly.newPlot('phase-chart', phaseData, phaseLayout, { responsive: true });
        
        // Store chart references
        populationChart = document.getElementById('population-chart');
        phaseChart = document.getElementById('phase-chart');
    }
}

// Reset form to default values
function resetDefaults() {
    if (modelData && modelData.initial_conditions) {
        document.getElementById('initial-prey').value = parseFloat(modelData.initial_conditions.prey).toFixed(2);
        document.getElementById('initial-predator').value = parseFloat(modelData.initial_conditions.predator).toFixed(2);
    }
    document.getElementById('time-range').value = '0,10';
    document.getElementById('num-points').value = '50';
    
    updateStatus('Parameter telah direset ke nilai default', 'success');
    document.getElementById('status-indicator').className = 'status-indicator success';
}

// Update status message
function updateStatus(message, type) {
    const statusElement = document.getElementById('status-text');
    statusElement.textContent = message;
    
    // Remove existing classes
    statusElement.className = '';
    
    // Add type-specific class
    if (type === 'success') {
        statusElement.classList.add('success');
    } else if (type === 'error') {
        statusElement.classList.add('error');
    } else if (type === 'warning') {
        statusElement.classList.add('warning');
    }
}

// Add CSS for status messages
const style = document.createElement('style');
style.textContent = `
    .simulation-status .success {
        color: #27ae60;
        font-weight: 500;
    }
    .simulation-status .error {
        color: #e74c3c;
        font-weight: 500;
    }
    .simulation-status .warning {
        color: #f39c12;
        font-weight: 500;
    }
`;
document.head.appendChild(style);

console.log('Script loaded successfully');