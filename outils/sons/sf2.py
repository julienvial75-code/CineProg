import struct, sys
def lire(path):
    d=open(path,'rb').read()
    def chunks(b,o,e):
        while o<e:
            cid,sz=struct.unpack('<4sI',b[o:o+8]); yield cid,o+8,sz; o+=8+sz+(sz&1)
    smpl=None; shdr=None
    for cid,o,sz in chunks(d,12,len(d)):
        if cid==b'LIST':
            t=d[o:o+4]
            for c2,o2,s2 in chunks(d,o+4,o+sz):
                if c2==b'smpl': smpl=(o2,s2)
                if c2==b'shdr': shdr=(o2,s2)
    res=[]
    o,sz=shdr
    for i in range(sz//46-1):
        n,st,en,ls,le,rate,pitch,corr,link,typ=struct.unpack('<20sIIIIIBbHH',d[o+i*46:o+i*46+46])
        res.append(dict(nom=n.split(b'\0')[0].decode('latin1'),debut=st,fin=en,ls=ls,le=le,rate=rate,pitch=pitch))
    return d,smpl,res
if __name__=='__main__':
    d,s,r=lire(sys.argv[1])
    for x in r: print(x['nom'],x['rate'],x['pitch'],(x['fin']-x['debut'])/x['rate'])
