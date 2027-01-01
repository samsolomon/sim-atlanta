# Downtown arterial build · #1309

Strip owner on `samsolomon/arterial-yield-1601` from `cb7b1e88a`. Third slice of #1601. Prepare traffic signal heads, sample the streetcar path in batches of 80 points and check one course per step before installing the traffic meshes. Keep only stops whose heads can be placed when sizing the queues.

The draft PR tracks checks and A16 before and after gaps at `cam=1300,-6000,0,55,370`. Rebuild the transport bake and web bundle for release. No ceiling changes.
