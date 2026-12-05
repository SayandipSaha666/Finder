"""One wrapper for every no-agent Hermes job.
The deploy script copies this file under several names, and it acts on its own file name:
  ats-greenhouse.py | ats-lever.py | ats-ashby.py  -> ats_discovery.py <source>
  recalc.py | summary.py                           -> jobapi.py <command>
"""
import runpy, sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
NAME = Path(__file__).stem

if NAME.startswith('ats-'):
    import ats_discovery
    sys.exit(ats_discovery.main(NAME[4:], False))
sys.argv = ['jobapi.py', NAME]
runpy.run_path(str(HERE / 'jobapi.py'), run_name='__main__')
