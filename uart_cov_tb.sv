// ============================================================
// Constrained-Random TB + Coverage — full SV verification
// environment for the UART TX
// Portfolio project: "Constrained-Random TB + Coverage" (Hard)
// ============================================================
// Design decision: the scoreboard uses a queue ($) instead of a
// single expected-value register — it absorbs multiple in-flight
// transactions and stays correct regardless of pipeline depth or
// latency, where a single register silently passes or fails
// depending on timing.
// ============================================================

package uart_cov_pkg;

    class uart_txn;
        rand logic [7:0] data;
        rand logic [1:0] gap;
        constraint c_gap  { gap inside {[1:4]}; }
        constraint c_data {
            data dist { [8'h00:8'h1F] := 10,   // control chars
                        [8'h20:8'h7E] := 60,   // printable ASCII
                        [8'hFF:8'hFF] := 30 }; // max value
        }
    endclass

    class uart_scoreboard;
        logic [7:0] expected_q [$];

        function void write_expected(logic [7:0] data);
            expected_q.push_back(data);
        endfunction

        function void check_received(logic [7:0] data);
            logic [7:0] exp = expected_q.pop_front();
            if (data !== exp)
                $error("MISMATCH: got %0h expected %0h", data, exp);
        endfunction
    endclass

endpackage


// ------------------------------------------------------------
// Coverage collector — separate from the classes above since
// covergroups can't live inside a class-less package cleanly
// without a sampling handle; instantiated by the test's env.
// ------------------------------------------------------------
module uart_cov_collector (
    input uart_cov_pkg::uart_txn txn,
    input logic sample_ev
);
    covergroup uart_cg @(posedge sample_ev);
        cp_data: coverpoint txn.data {
            bins ctrl  = { [8'h00:8'h1F] };
            bins ascii = { [8'h20:8'h7E] };
            bins high  = { [8'h7F:8'hFF] };
        }
        cp_gap: coverpoint txn.gap {
            bins short = {1}; bins long = {[2:4]};
        }
        cx: cross cp_data, cp_gap;
    endgroup

    uart_cg cg = new();
endmodule
