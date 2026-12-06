"""
Manim supplementary cinematic VFX 2: Smartphone Interface Glitch & Signal Interference.
Subtle horizontal chromatic scanline bars and brief static tear flickers.
Transparent RGBA output; NO formulas or educational text.
"""
import numpy as np
from manim import *

config.pixel_width = 540
config.pixel_height = 960
config.frame_width = 9.0
config.frame_height = 16.0
config.frame_rate = 30
config.transparent = True


class PhoneGlitch(Scene):
    def construct(self):
        # 2.0 seconds = 60 transparent frames
        t_tracker = ValueTracker(0.0)
        rng = np.random.default_rng(1147)

        bars = VGroup()
        specs = []
        for i in range(18):
            y0 = float(rng.uniform(-6.2, 5.8))
            h0 = float(rng.uniform(0.03, 0.14))
            w0 = float(rng.uniform(1.8, 7.6))
            x0 = float(rng.uniform(-1.6, 1.6))
            phase = float(rng.uniform(0, 1.0))
            col = ["#58e3ff", "#ff5a6e", "#f7c873", "#e2f5ff"][i % 4]
            specs.append((x0, y0, w0, h0, phase, col))
            rect = Rectangle(width=w0, height=h0, fill_color=col, fill_opacity=0.0, stroke_width=0)
            bars.add(rect)

        def update_bars(group):
            t = t_tracker.get_value()
            # Trigger sharp brief glitch bursts around t = 0.28, 0.85, 1.48
            burst = (
                np.exp(-((t - 0.28) / 0.08) ** 2)
                + 0.95 * np.exp(-((t - 0.85) / 0.10) ** 2)
                + 0.85 * np.exp(-((t - 1.48) / 0.09) ** 2)
            )
            f_idx = int(round(t * 30))
            local_rng = np.random.default_rng(9000 + f_idx * 17)
            for rect, (x0, y0, w0, h0, ph, col) in zip(group, specs):
                active = local_rng.random() < (0.55 * burst)
                if active and burst > 0.12:
                    jx = float(local_rng.uniform(-1.1, 1.1))
                    jy = float(local_rng.uniform(-0.25, 0.25))
                    rect.move_to([x0 + jx, y0 + jy, 0.0])
                    op = float(np.clip(burst * local_rng.uniform(0.12, 0.34), 0.0, 0.36))
                    rect.set_fill(col, opacity=op)
                else:
                    rect.set_fill(col, opacity=0.0)

        bars.add_updater(update_bars)
        self.add(bars)
        self.play(t_tracker.animate.set_value(2.0), run_time=2.0, rate_func=linear)
