# declaration-order

Checks that each TypeScript file lists its imports first, then its runtime code, then its exported types, then the types only it uses. The reader then sees what a file does before the shapes it works with.

`declaration-order` lists the declarations out of that order in the folder it runs in and fails when it finds one. `declaration-order --fix` moves them; the runtime code keeps its order, and each declaration moves with the comments right above it. It skips installed packages, build output and the `generated` folders.
