import gymnasium as gym
from gymnasium import spaces
import numpy as np


class OrbitAvoidanceEnv(gym.Env):
    def __init__(self):
        super().__init__()

        self.observation_space = spaces.Box(
            low=-10000,
            high=10000,
            shape=(6,),
            dtype=np.float32
        )

        self.action_space = spaces.Box(
            low=-1,
            high=1,
            shape=(3,),
            dtype=np.float32
        )

        self.state = np.zeros(6, dtype=np.float32)

    def reset(self, seed=None, options=None):
        self.state = np.random.uniform(-1000, 1000, 6).astype(np.float32)
        return self.state, {}

    def step(self, action):
        self.state[:3] += action * 10

        distance = np.linalg.norm(self.state[:3])
        fuel_cost = np.linalg.norm(action)

        reward = distance - fuel_cost * 5

        terminated = False
        truncated = False

        return self.state, reward, terminated, truncated, {}