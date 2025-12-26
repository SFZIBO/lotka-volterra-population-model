import os
from flask import Flask, render_template, jsonify, request
import numpy as np
from model.model_loader import LotkaVolterraModel

# Initialize Flask app
app = Flask(__name__, 
            template_folder='templates',
            static_folder='static')

# Load the trained model
try:
    model = LotkaVolterraModel('model')
    print("✅ Model loaded successfully")
except Exception as e:
    print(f"❌ Error loading model: {e}")
    model = None

@app.route('/')
def home():
    """Home page with model information and simulation interface"""
    if model is None:
        return "Model failed to load. Please check the model files.", 500
    
    # Get model information
    model_info = model.get_model_info()
    
    return render_template('index.html', 
                          model_info=model_info)

@app.route('/predict', methods=['POST'])
def predict():
    """API endpoint for making predictions"""
    if model is None:
        return jsonify({'error': 'Model not loaded'}), 500
    
    try:
        # Get input data from request
        data = request.json
        
        # Parse time points
        if 'time_range' in data and data['time_range']:
            time_range = [float(t) for t in data['time_range'].split(',')]
            time_points = np.linspace(time_range[0], time_range[1], int(data.get('num_points', 50)))
        else:
            # Default time range
            time_points = np.linspace(0, 10, 50)
        
        # Parse initial conditions
        initial_prey = float(data.get('initial_prey', model.initial_prey))
        initial_predator = float(data.get('initial_predator', model.initial_predator))
        
        # Make prediction
        result = model.predict(
            time_points=time_points.tolist(),
            initial_conditions=(initial_prey, initial_predator)
        )
        
        # Add metadata to response
        result['metadata'] = {
            'initial_conditions': {
                'prey': initial_prey,
                'predator': initial_predator
            },
            'time_range': [float(time_points[0]), float(time_points[-1])],
            'model_info': model.get_model_info()
        }
        
        return jsonify(result)
    
    except Exception as e:
        import traceback
        error_msg = traceback.format_exc()
        print(f"Prediction error: {error_msg}")
        return jsonify({'error': str(e), 'details': error_msg}), 400

@app.route('/model-info')
def model_info():
    """API endpoint to get model information"""
    if model is None:
        return jsonify({'error': 'Model not loaded'}), 500
    
    return jsonify(model.get_model_info())

if __name__ == '__main__':
    # Create necessary directories if they don't exist
    os.makedirs('templates', exist_ok=True)
    os.makedirs('static/css', exist_ok=True)
    os.makedirs('static/js', exist_ok=True)
    
    # Run the app
    app.run(debug=True, host='0.0.0.0', port=5000)