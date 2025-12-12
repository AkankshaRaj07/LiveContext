import React, { useEffect, useRef } from 'react';

interface VisualizerProps {
  isPlaying: boolean;
}

const Visualizer: React.FC<VisualizerProps> = ({ isPlaying }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationId: number;
    const bars = 20;
    const barWidth = canvas.width / bars;

    const render = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      
      for (let i = 0; i < bars; i++) {
        // If playing, randomize height, else flatline
        const height = isPlaying 
          ? Math.random() * canvas.height * 0.8 + 5 
          : 2;
        
        // Gradient color
        const gradient = ctx.createLinearGradient(0, canvas.height - height, 0, canvas.height);
        gradient.addColorStop(0, '#8b5cf6'); // Violet-500
        gradient.addColorStop(1, '#10b981'); // Emerald-500
        
        ctx.fillStyle = gradient;
        
        // Center the visualization vertically slightly
        const y = (canvas.height - height) / 2;
        
        ctx.fillRect(i * barWidth, y, barWidth - 2, height);
      }
      
      // Slow down animation loop slightly for a "chill" vibe if needed, but RAF is fine
      animationId = requestAnimationFrame(render);
    };

    render();

    return () => cancelAnimationFrame(animationId);
  }, [isPlaying]);

  return (
    <canvas 
      ref={canvasRef} 
      width={300} 
      height={60} 
      className="w-full h-full opacity-80"
    />
  );
};

export default Visualizer;