"""Read the game's exe as text. Never run the exe.

python3 -I tools/exe.py list              make local-data/exe/asm.txt (needs objdump, 40 MB)
python3 -I tools/exe.py show 726c80 726d60  print a code range, with the constants and texts it uses
python3 -I tools/exe.py calls 4666d0        print the calls and jumps to an address
"""
import re
import struct
import subprocess
import sys
from pathlib import Path

FOLDER = Path(__file__).resolve().parent.parent / 'local-data' / 'exe'
EXE = FOLDER / 'GC2TwilightOfTheArnor.exe'
LISTING = FOLDER / 'asm.txt'


def make_listing():
    text = subprocess.run(['objdump', '-d', '--no-show-raw-insn', '--x86-asm-syntax=intel', str(EXE)],
                          capture_output=True, text=True, check=True).stdout
    with LISTING.open('w') as out:
        for line in text.split('\n'):
            line = re.sub(r' *#.*', '', line.replace('dword ptr ', '')).replace('\t', ' ')
            out.write(re.sub(r' +', ' ', line) + '\n')


def reader():
    data = EXE.read_bytes()
    pe = struct.unpack_from('<I', data, 60)[0]
    count = struct.unpack_from('<H', data, pe + 6)[0]
    table = pe + 24 + struct.unpack_from('<H', data, pe + 20)[0]
    base = struct.unpack_from('<I', data, pe + 52)[0]
    sections = [struct.unpack_from('<4I', data, table + 40 * i + 8) for i in range(count)]

    def offset(address):
        for _, start, size, place in sections:
            if start <= address - base < start + size:
                return place + address - base - start
        return None
    return data, offset


def show(first, last):
    data, offset = reader()
    for line in LISTING.open():
        m = re.match(r' *([0-9a-f]{6}):', line)
        if not m or int(m[1], 16) < first:
            continue
        if int(m[1], 16) > last:
            break
        line = line.rstrip()
        if 'int3' in line:
            continue
        m = re.search(r'\b(8\d{6})\b', line)
        at = m and offset(int(m[1]))
        if at:
            text = data[at:at + 60].split(b'\0')[0].decode('latin1')
            if 'push' in line or ('mov e' in line and '[' not in line.split(',')[1]):
                line += f'  "{text}"'
            elif 'qword' in line:
                line += '  =%g' % struct.unpack_from('<d', data, at)[0]
            else:
                line += '  =%d / %g' % (struct.unpack_from('<i', data, at)[0], struct.unpack_from('<f', data, at)[0])
        print(line)


def calls(address):
    for line in LISTING.open():
        if re.search(r'(call|jmp) 0x%x\b' % address, line):
            print(line.rstrip())


if __name__ == '__main__':
    command, *values = sys.argv[1:] or ['']
    numbers = [int(v, 16) for v in values]
    if command == 'list' and not numbers:
        make_listing()
    elif command == 'show' and len(numbers) == 2:
        show(*numbers)
    elif command == 'calls' and len(numbers) == 1:
        calls(*numbers)
    else:
        sys.exit(__doc__)
