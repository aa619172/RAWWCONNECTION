"""Create time-aligned visualizer data from the existing approved preview MP3s.
No music is generated, altered or re-exported."""
from pathlib import Path
import re, json, subprocess, numpy as np, base64, hashlib, csv, argparse
parser=argparse.ArgumentParser(description='Generate visualizer traces for the existing catalog MP3s')
parser.add_argument('--project-root',type=Path,default=Path(__file__).resolve().parents[1])
parser.add_argument('--audit',type=Path,default=Path('visualizer_audit.csv'))
args=parser.parse_args()
root=args.project_root.resolve()
source=root/'src/catalog.ts'
text=source.read_text()
entries=re.findall(r'"id": "([^"]+)"[\s\S]*?"preview": "([^"]+)"',text)
assert entries and len(set(i for i,_ in entries))==len(entries)
rate=22050; fps=25; nfft=2048; nbands=36; step=nbands+1
centers=np.geomspace(35,10200,nbands)
freq=np.fft.rfftfreq(nfft,1/rate)
window=np.hanning(nfft).astype(np.float32)
# Smooth triangular weighting, widened at low frequencies to respect FFT resolution.
weights=[]
for i,fc in enumerate(centers):
    lower=centers[i-1] if i else 22
    upper=centers[i+1] if i+1<nbands else min(rate/2,11600)
    left=max(fc-lower,rate/nfft)
    right=max(upper-fc,rate/nfft)
    w=np.maximum(0,1-np.where(freq<fc,(fc-freq)/left,(freq-fc)/right))
    if w.sum()==0:w[np.argmin(np.abs(freq-fc))]=1
    weights.append(w/w.sum())
weights=np.asarray(weights,dtype=np.float32)
traces={}; audit=[]
for idx,(track,path) in enumerate(entries):
    p=root/'public'/path
    assert p.is_file(),p
    raw=subprocess.check_output(['ffmpeg','-v','error','-i',str(p),'-f','f32le','-ac','2','-ar',str(rate),'pipe:1'])
    pcm=np.frombuffer(raw,dtype='<f4').reshape(-1,2)
    dur=len(pcm)/rate
    assert 25.9<dur<26.15,(p,dur)
    count=int(np.ceil(dur*fps))
    time=np.minimum((np.arange(count)/fps*rate).round().astype(int),len(pcm)-1)
    padded=np.pad(pcm,((nfft//2,nfft//2),(0,0)))
    # Center frames on media currentTime, retaining stereo energy even for out-of-phase material.
    frames=padded[time[:,None]+np.arange(nfft)[None,:]]
    spectrum=np.fft.rfft(frames*window[None,:,None],axis=1)
    powers=np.mean(np.abs(spectrum)**2,axis=2)/(window.sum()**2)
    band_power=powers@weights.T
    db=10*np.log10(np.maximum(band_power,1e-12))
    p95=np.percentile(db,95,axis=0)
    top=np.percentile(db,98)
    # Preserve actual dynamics and spectral shape without allowing quiet frequency bands to vanish.
    band_ref=np.maximum(p95,top-26)
    strength=np.clip((db-(band_ref-33))/34,0,1)
    relative=np.clip((p95-(top-40))/40,.17,1.0)
    levels=(strength**1.12)*(0.38+0.62*relative[None,:])
    # Transient energy rises on kick/snare/percussion; this is computed from the recordings.
    # Beat pulse is based on positive spectral flux, not a synthetic BPM loop.
    flux=np.maximum(np.diff(strength,axis=0,prepend=strength[:1]),0)
    lowmask=(centers<=220)
    flux_mix=(.55*np.mean(flux[:,lowmask],axis=1)+.45*np.mean(flux,axis=1))
    maxflux=max(float(np.percentile(flux_mix,96)),.015)
    onset=np.clip(flux_mix/maxflux,0,1)**1.15
    pulse=np.zeros_like(onset)
    for j,v in enumerate(onset):
        pulse[j]=max(v,pulse[j-1]*.61 if j else 0)
    # Quieter independent channels are not filled with invented animation.
    envelope=np.sqrt(np.mean(frames**2,axis=(1,2)))
    gate=np.clip(envelope/(max(np.percentile(envelope,90),1e-7)*.11),0,1)
    levels*=gate[:,None]
    pulse*=gate
    packed=np.rint(np.clip(np.column_stack((levels,pulse)),0,1)*255).astype(np.uint8)
    assert packed.shape==(count,step)
    encoded=base64.b64encode(packed.tobytes()).decode('ascii')
    traces[track]=encoded
    audit.append(dict(track=track,preview=path,frames=count,seconds=round(dur,4),fps=fps,bands=nbands,unique_frames=np.unique(packed,axis=0).shape[0],peak_transient=int(packed[:,-1].max()),source_sha256=hashlib.sha256(p.read_bytes()).hexdigest()))
    if (idx+1)%20==0 or idx==len(entries)-1:print(f'Analyzed {idx+1}/{len(entries)} previews',flush=True)
assert all(a['unique_frames']>30 for a in audit)
dest=root/'src/visualizerData.ts'
dest.write_text('''// Derived time-aligned frequency energy and transient envelopes from the existing preview recordings.\n// Bytes per frame: 36 logarithmic frequency bands followed by one onset intensity.\n// Never connect or reroute the media element through Web Audio: the audio path stays unchanged.\nexport const visualizerFPS = 25\nexport const visualizerBands = 36\nexport const visualizerTraces: Record<string, string> = '''+json.dumps(traces,separators=(',',':'))+'\n')
with args.audit.open('w',newline='') as f:
    w=csv.DictWriter(f,fieldnames=list(audit[0]));w.writeheader();w.writerows(audit)
print('Generated',dest,'bytes:',dest.stat().st_size,flush=True)
