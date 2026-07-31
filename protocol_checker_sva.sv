// ============================================================
// Protocol Checker (SVA) — valid/ready handshake assertions,
// bound in from outside the DUT
// Portfolio project: "Protocol Checker (SVA)" (Medium)
// ============================================================
// Design decision: `bind` attaches the checker instead of
// instantiating it inside the DUT — the checker travels with
// the verification environment and is reusable across any
// project using the same protocol, with zero edits to the RTL.
// ============================================================

module handshake_checker (
    input logic clk,
    input logic rst_n,
    input logic valid,
    input logic ready
);

    // valid must stay high until ready arrives — can't be
    // withdrawn mid-handshake
    property valid_stable;
        @(posedge clk) disable iff (!rst_n)
        (valid && !ready) |=> valid;
    endproperty
    assert property (valid_stable)
        else $error("valid dropped before ready at t=%0t", $time);

    // once valid rises, ready must arrive within 8 cycles
    property ready_timeout;
        @(posedge clk) disable iff (!rst_n)
        $rose(valid) |-> ##[1:8] ready;
    endproperty
    assert property (ready_timeout)
        else $error("ready timeout: no ack within 8 cycles");

    // confirm the slow-ack corner case is actually exercised
    cover property (@(posedge clk) $rose(valid) ##7 ready);

endmodule


// ------------------------------------------------------------
// Example usage: attach without touching the DUT source
// ------------------------------------------------------------
// bind dut_top handshake_checker u_chk (
//     .clk(clk), .rst_n(rst_n),
//     .valid(m_valid), .ready(s_ready)
// );
