#!/usr/bin/env python3
"""Original low-resolution pixel motifs for fictional player weapons, no external asset imports.
Each shape is an authored raster matrix; source colors are deliberately distinguishable."""
from pathlib import Path
import struct,zlib,json
ROOT=Path(__file__).resolve().parents[1]
P=ROOT/'assets/halo/attacks/weapon'
P.mkdir(parents=True,exist_ok=True)
# Glyphs are ordered silhouette shadow, saturated edge, lit interior, luminous core, highest highlight.
# Only artwork, not real-world geometry or physical values.
PROFILES={
'plasma-rifle':(('14384a','187a91','3bd1d6','a0ffdf','f2ffff'),['...112221....','..12333321...','11234444321..','.12345554321.','..123443321..','....12221....'],True,False),
'stalker-bolt':(('381c25','953348','ed5873','ffb1a2','fff9e7'),['......123......','...11234421....','1122345554321..','...11234421....','......123......'],True,False),
'fuel-rod':(('233d19','468328','82e75f','c4ff89','fdffca'),['......1122.....','...112344321...','11223445554321.','...112344321...','......1122.....'],True,False),
'brute-grenade':(('332722','876042','cc9b65','edc29a','ffdeb1'),['.....1111....','...1234321...','..12344321...','11234543211..','..12344321...','...1234321...','.....1111....'],True,False),
'rocket-hydra':(('342d30','6d7775','9faeab','ecc487','fff1c2'),['.....111111....','....12333321...','1122344443321..','22334554333221.','1122344443321..','....12333321...','.....111111....'],True,False),
'rocket-tracker':(('2d2420','846745','c7b182','ffbc52','fff2bb'),['........11.....','.....111221....','..11223344321..','22334445554321.','..11223344321..','.....111221....','........11.....'],True,False),
'spiker':(('2e1f1a','7d4d2b','ce8c4c','ffc783','fff1d3'),['...........1.','....11222321.','1112233445431','....11222321.','...........1.'],True,False),
'skewer':(('362924','806950','b5a389','e4cdb2','fff5dc'),['112...........','..12333333321.','11234444445541','..12333333321.','112...........'],True,False),
'plasma-flame':(('632715','b04219','ef6925','ffb74d','fff4a0'),['........112...','...11.12321...','.11232123421..','1234323454321.','.2345434554321','..12343234421.','.....112231...'],True,False),
'ravager-bolt':(('431a23','ac2435','fb5545','ff9e5c','fff4d6'),['......11......','...11233321...','..1234554321..','11234455544321','..1234554321..','...11233321...','......11......'],True,False),
'cindershot':(('4c2918','aa641e','ef9c31','ffe17a','fffce1'),['.....111.....','...1233321...','..123444321..','.12345554321.','.23455555432.','.12345554321.','..123444321..','...1233321...','.....111.....'],False,True),
'heatwave':(('462660','8b49ac','d894ec','fbb4ff','fff4fe'),['....111...','...12321..','..1234321.','.123454321','1234554321','.123454321','..1234321.','...12321..','....111...'],True,False),
'boltshot':(('4a2819','b45f18','f09e29','ffd777','fff6dc'),['....111...','...12321..','..1234321.','1123455431','..1234321.','...12321..','....111...'],True,False),
'beam-rifle':(('321d6b','6841ab','a682d8','e4bcff','fcf6ff'),['....112233321111....','11223344444332211111','22334455555443332222','11223344444332211111','....112233321111....'],True,False),
'sentinel-beam':(('633019','b76821','eca63a','ffeb90','ffffed'),['1..1..1..1..1..1..1.','22222222222222222222','34444444444444444443','55555555555555555555','34444444444444444443','22222222222222222222','.1..1..1..1..1..1..1'],True,False),
'focus-beam':(('3a245a','744bb0','b78efa','decbff','fffaff'),['11111111111111111111','22222222222222222222','33333333333333333333','55555555555555555555','33333333333333333333','22222222222222222222','11111111111111111111'],True,False),
'binary-beam':(('661b17','b63b1b','ed712c','ffd776','fff5d9'),['22222222222222222222','44444444444444444444','....................','11111111111111111111','55555555555555555555','11111111111111111111','....................','44444444444444444444','22222222222222222222'],True,False),
'railgun-shot':(('37271c','9b5c1c','ec9933','ffd476','fff5db'),['.....123211.......','111234444432211111','223455555554433321','111234444432211111','.....123211.......'],True,False),
'energy-sword':(('1b5572','3da5cb','87dfff','c8faff','ffffff'),['..........1121..','.......1123431..','....1123444321..','112344543321....','2345554321......','112344543321....','....1123444321..','.......1123431..','..........1121..'],True,False),
'gravity-hammer':(('283043','596a87','92b8dc','ccedff','fffaff'),['.......11.......','...111222111....','..12333433221...','.123445443321..','12345555554321.','12345555554321.','.123445443321..','..12333433221...','...111222111....','.......11.......'],False,False),
'cryo-bomb':(('19445b','347e9c','72cfe2','c2f9ff','f9ffff'),['....11211....','...1234321...','..123454321..','.12344544321.','1234555554321','.12344544321.','..123454321..','...1234321...','....11211....'],False,True),
'infusion-charge':(('39274c','7c3f81','d66db3','c6fac0','f9ffda'),['....111....','..1223321..','.123443321.','12345544321','12345554321','12334443221','.123333321.','..1233321..','....111....'],False,True),
'forerunner-disc':(('552d17','a55a20','f9a239','ffdd85','fffadd'),['...111111...','..12333321..','.1234444321.','1234....4321','1234....4321','1234....4321','.1234444321.','..12333321..','...111111...'],False,True),
'dynamo-grenade':(('233344','456b93','7bd8ff','b5f9ff','f8ffff'),['...111...','..12321..','.1234321.','123454321','123454321','123454321','.1234321.','..12321..','...111...'],False,True),
'shroud-charge':(('30254b','675782','a894c0','d6c4ee','faf5ff'),['...111111...','..12333321..','.1234444321.','123455554321','123455554321','.1234444321.','..12333321..','...111111...'],False,True),
}
# Distinct campaign variants are represented by appropriate energy silhouettes,
# rather than turning red/green variants into the same cyan base blade.
PROFILES["bloodblade"]=(("4a1746","a42d75","f04c84","ffb1b8","fff2e8"),PROFILES["energy-sword"][1],True,False)
PROFILES["infected-blade"]=(("344128","668823","a6d837","dff179","ffffe5"),PROFILES["energy-sword"][1],True,False)
PROFILES["calcine-arc"]=(("341f45","783b85","db72d8","ffb8f2","fff6f4"),["..1..3.........","...23.21..1....","112345432.23...","......234543211","........21...1."],True,False)
PROFILES["purging-arc"]=(("173c67","326caf","72d9ff","fff3a1","ffffff"),["..2...13..2....",".233.245.234...","123454543454321","...2132..123...","..1.......1...."],True,False)
PROFILES["bulldog-pellet"]=(("422c16","a36925","e29a42","ffca66","fff0b9"),["...1234..","112344541","...1234.."],True,False)
PROFILES["gravity-hammer"]=(PROFILES["gravity-hammer"][0],[".......11.......","...1122..2211...","..123......321..",".123........321.","123..........321",".234....11..432.","..234..122.432..","...2344444432...",".....123321....."],False,False)
PROFILES["hammer-rush"]=(("394469","667bad","a1c6ff","e3f0ff","ffffff"),PROFILES["gravity-hammer"][1],False,False)
PROFILES["hammer-diminisher"]=(("532c2e","a64b40","f17b49","ffb681","fff6d9"),PROFILES["gravity-hammer"][1],False,False)
def png(name,pal,rows):
 w=max(map(len,rows));h=len(rows); colors=[bytes((0,0,0,0))]+[bytes.fromhex(c+'ff') for c in pal]
 raw=b''.join(b'\0'+b''.join(colors[int(v)] if v!='.' else colors[0] for v in row.ljust(w,'.')) for row in rows)
 def chunk(k,d):return struct.pack('>I',len(d))+k+d+struct.pack('>I',zlib.crc32(k+d)&0xffffffff)
 (P/(name+'.png')).write_bytes(b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>IIBBBBB',w,h,8,6,0,0,0))+chunk(b'IDAT',zlib.compress(raw,9))+chunk(b'IEND',b''))
 return [w,h]
families={}
for name,(palette,rows,direction,spin) in PROFILES.items():
 families[name]=png(name,palette,rows)+[int(direction),int(spin),['#'+p for p in palette]]
print(json.dumps(families,separators=(',',':')))
