// Minimal Windows GUI launcher. The collector itself remains the bundled Node app.
using System;
using System.Diagnostics;
using System.IO;
using System.Windows.Forms;
static class LedgerLauncher {
    [STAThread]
    static int Main(string[] args) {
        try {
            string root = AppDomain.CurrentDomain.BaseDirectory;
            string entry = Path.Combine(root, "app", "ledger.js");
            ProcessStartInfo info = new ProcessStartInfo(Path.Combine(root, "runtime", "node.exe"));
            info.Arguments = "\"" + entry + "\" " + (args.Length == 1 && args[0] == "--version" ? "--version" : args.Length == 1 && args[0] == "--disable-background" ? "background-off" : "desktop");
            info.WorkingDirectory = root;
            info.UseShellExecute = false;
            info.CreateNoWindow = true;
            info.EnvironmentVariables["LEDGER_BUNDLED"] = "1";
            info.EnvironmentVariables["LEDGER_CLI_ENTRY"] = entry;
            using (Process child = Process.Start(info)) {
                child.WaitForExit();
                if (child.ExitCode != 0 && args.Length == 0)
                    MessageBox.Show("Ledger could not finish opening. Try reopening it from the Start menu. Your local data has not been removed.", "Ledger", MessageBoxButtons.OK, MessageBoxIcon.Error);
                return child.ExitCode;
            }
        } catch (Exception) {
            MessageBox.Show("Ledger could not start. Reinstall the application from ledger.imagineqira.com. Your local data is separate from the installation.", "Ledger", MessageBoxButtons.OK, MessageBoxIcon.Error);
            return 1;
        }
    }
}
