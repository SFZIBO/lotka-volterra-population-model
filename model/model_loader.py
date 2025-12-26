import json
import numpy as np
from scipy.integrate import solve_ivp
import os

class LotkaVolterraModel:
    def __init__(self, model_dir='model'):
        """Initialize the model by loading parameters from JSON file"""
        self.model_dir = model_dir
        self.params_path = os.path.join(model_dir, 'lotka_volterra_params.json')
        
        if not os.path.exists(self.params_path):
            raise FileNotFoundError(f"Model parameters not found at {self.params_path}")
        
        # Load parameters
        with open(self.params_path, 'r') as f:
            self.params = json.load(f)
        
        # Extract parameters
        self.alpha = self.params['alpha']
        self.beta = self.params['beta']
        self.gamma = self.params['gamma']
        self.delta = self.params['delta']
        self.initial_prey = self.params['initial_prey']
        self.initial_predator = self.params['initial_predator']
        self.time_span = self.params['time_span']
        
        print(f"Model loaded successfully. Parameters:")
        print(f"  alpha (prey growth): {self.alpha:.4f}")
        print(f"  beta (predation rate): {self.beta:.4f}")
        print(f"  gamma (predator death): {self.gamma:.4f}")
        print(f"  delta (predator efficiency): {self.delta:.4f}")
    
    def lotka_volterra(self, t, z):
        """Lotka-Volterra equations using loaded parameters"""
        x, y = z  # x = prey, y = predator
        dxdt = self.alpha * x - self.beta * x * y
        dydt = self.delta * x * y - self.gamma * y
        return [dxdt, dydt]
    
    def predict(self, time_points=None, initial_conditions=None):
        """
        Make predictions for given time points
        
        Parameters:
        time_points: array-like, optional
            Time points for prediction. If None, uses default time span
        initial_conditions: tuple (prey0, predator0), optional
            Initial conditions. If None, uses training initial conditions
        
        Returns:
        dict with 'time', 'prey', 'predator' arrays
        """
        if initial_conditions is None:
            x0, y0 = self.initial_prey, self.initial_predator
        else:
            x0, y0 = initial_conditions
        
        if time_points is None:
            t_eval = np.linspace(self.time_span[0], self.time_span[1], 100)
        else:
            t_eval = np.array(time_points)
            t_eval = np.sort(t_eval)  # Ensure time points are sorted
        
        # Ensure initial conditions are valid
        x0 = max(x0, 0.1)  # Avoid zero or negative values
        y0 = max(y0, 0.1)
        
        # Solve the ODE system
        try:
            sol = solve_ivp(
                self.lotka_volterra, 
                [t_eval[0], t_eval[-1]], 
                [x0, y0],
                t_eval=t_eval,
                method='LSODA',
                rtol=1e-6,
                atol=1e-9
            )
        except Exception as e:
            print(f"Error in ODE solver: {e}")
            # Fallback to simple exponential growth/decay
            prey = x0 * np.exp(self.alpha * (t_eval - t_eval[0]))
            predator = y0 * np.exp(-self.gamma * (t_eval - t_eval[0]))
            return {
                'time': t_eval.tolist(),
                'prey': prey.tolist(),
                'predator': predator.tolist(),
                'success': False,
                'message': str(e)
            }
        
        # Handle integration failures gracefully
        if not sol.success:
            print(f"Warning: Integration failed: {sol.message}")
            # Return simple growth as fallback
            prey = x0 * np.exp(self.alpha * (t_eval - t_eval[0]))
            predator = y0 * np.exp(-self.gamma * (t_eval - t_eval[0]))
            return {
                'time': t_eval.tolist(),
                'prey': prey.tolist(),
                'predator': predator.tolist(),
                'success': False,
                'message': sol.message
            }
        
        return {
            'time': sol.t.tolist(),
            'prey': sol.y[0].tolist(),
            'predator': sol.y[1].tolist(),
            'success': True,
            'parameters': {
                'alpha': self.alpha,
                'beta': self.beta,
                'gamma': self.gamma,
                'delta': self.delta
            },
            'equilibrium': {
                'prey': self.gamma / self.delta,
                'predator': self.alpha / self.beta
            }
        }
    
    def get_model_info(self):
        """Return model information and metadata"""
        return {
            'model_name': 'Lotka-Volterra Predator-Prey Model',
            'version': self.params.get('model_version', '1.0'),
            'training_date': self.params.get('training_date', 'Unknown'),
            'description': self.params.get('description', 'No description'),
            'species': self.params.get('species', {}),
            'performance_metrics': self.params.get('metrics', {}),
            'initial_conditions': {
                'prey': self.initial_prey,
                'predator': self.initial_predator
            },
            'parameters': {
                'alpha': self.alpha,
                'beta': self.beta,
                'gamma': self.gamma,
                'delta': self.delta
            },
            'parameter_ranges': {
                'prey_suitable_range': [0, self.initial_prey * 10],
                'predator_suitable_range': [0, self.initial_predator * 10]
            }
        }